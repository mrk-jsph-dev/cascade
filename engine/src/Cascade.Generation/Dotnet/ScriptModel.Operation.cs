using Cascade.Generation.Ir;
using Scriban.Runtime;

namespace Cascade.Generation.Dotnet;

internal sealed partial class ScriptModel
{
    private static ScriptObject Operation(string solutionName, ProjectIr project, OperationIr op, Dictionary<string, ScriptObject> sources, Dictionary<string, ScriptObject> clients)
    {
        bool dapper = project.Persistence == "dapper";
        HttpTriggerIr? http = op.Http;
        string? request = http?.RequestContract;
        string? key = http?.KeyParameter;
        string resultType = http is null ? string.Empty : op.ResponseContract is { } response ? $"OperationResult<{response}>" : "OperationResult";
        bool fluent = project.Validation == "fluentvalidation" && request is not null;

        // Sources written in the operation's transaction: its writes, the outbox it adds to and
        // the inbox it records in.
        var written = new HashSet<string>(op.WrittenSources, StringComparer.Ordinal);
        foreach (StepIr step in op.Steps.Where(s => s.Outbox && s.Source is not null))
        {
            written.Add(step.Source!);
        }

        if (op.Message?.InboxSource is { } inbox)
        {
            written.Add(inbox);
        }

        List<string> writtenInOrder = [.. op.UsedSources.Where(written.Contains)];

        var constructor = new List<string>();
        constructor.AddRange(op.UsedSources.Select(v => $"{sources[v]["class_name"]} {v}"));
        constructor.AddRange(op.UsedClients.Select(v => $"{clients[v]["class_name"]} {v}"));
        if (op.UsesPublisher)
        {
            constructor.Add("IMessagePublisher publisher");
        }

        if (op.UsesCache)
        {
            constructor.Add("IDistributedCache cache");
        }

        constructor.Add("TimeProvider timeProvider");
        constructor.Add($"ILogger<{op.Name}Handler> logger");

        var parameters = new List<string>();
        var handlerArguments = new List<string>();
        var endpointParameters = new List<string>();
        var controllerParameters = new List<string>();
        foreach (string parameter in http?.RouteParameters ?? [])
        {
            parameters.Add($"string {parameter}");
            handlerArguments.Add(parameter);
            endpointParameters.Add($"string {parameter}");
            controllerParameters.Add($"string {parameter}");
        }

        if (request is not null)
        {
            parameters.Add($"{request} request");
            handlerArguments.Add("request");
            endpointParameters.Add($"{request} request");
            controllerParameters.Add($"[FromBody] {request} request");
            if (fluent)
            {
                endpointParameters.Add($"IValidator<{request}> validator");
                controllerParameters.Add($"[FromServices] IValidator<{request}> validator");
            }
        }

        if (op.Message is { } message)
        {
            parameters.Add($"{message.Contract} message");
            parameters.Add("MessageContext context");
        }

        parameters.Add("CancellationToken cancellationToken");
        handlerArguments.Add("cancellationToken");
        endpointParameters.Add($"{op.Name}Handler handler");
        endpointParameters.Add("CancellationToken cancellationToken");
        controllerParameters.Add("CancellationToken cancellationToken");

        var results = new List<string> { op.ResponseContract is { } body ? $"Ok<{body}>" : "NoContent" };
        if (key is not null)
        {
            results.Add("NotFound");
        }

        if (fluent)
        {
            results.Add("ValidationProblem");
        }

        StepIr? cacheSet = op.Steps.FirstOrDefault(s => s.Kind == "cache-set");
        return new ScriptObject
        {
            ["name"] = op.Name,
            ["kebab"] = op.Kebab,
            ["summary"] = http is not null
                ? $"Handles {http.Verb} {http.Path}"
                : $"Handles {op.Message!.Contract} messages from the {op.Message.Topology.Queue} queue",
            ["http"] = http is null ? null : new ScriptObject
            {
                ["verb"] = http.Verb,
                ["verb_pascal"] = http.VerbPascal,
                ["path"] = http.Path,
                ["request_contract"] = request,
            },
            ["message"] = op.Message is null ? null : new ScriptObject
            {
                ["contract"] = op.Message.Contract,
                ["key_property"] = op.Message.KeyProperty,
                ["inbox"] = op.Message.Inbox,
                ["inbox_source"] = op.Message.InboxSource,
                ["inbox_class"] = op.Message.InboxSource is { } inboxVariable ? sources[inboxVariable]["class_name"] : null,
                ["topology"] = Queue(op.Message.Topology),
            },
            ["steps"] = Array(op.Steps.Select(s => Step(s, sources, clients, written))),
            ["response_contract"] = op.ResponseContract,
            ["result_type"] = resultType,
            ["not_found"] = op.ResponseContract is { } missing ? $"OperationResult.NotFound<{missing}>()" : "OperationResult.NotFound()",
            ["return_type"] = http is null ? "Task" : $"Task<{resultType}>",
            ["parameters"] = string.Join(", ", parameters),
            ["constructor"] = string.Join(", ", constructor),
            ["key_parameter"] = key,
            ["can_be_not_found"] = key is not null,
            ["payload"] = request is not null
                ? "JsonSerializer.Serialize(request, ContractJson.Options)"
                : op.Message is not null ? "JsonSerializer.Serialize(message, ContractJson.Options)" : "\"{}\"",
            ["sources"] = Array(op.UsedSources.Select(v => new ScriptObject { ["variable"] = v, ["written"] = written.Contains(v) })),
            ["written_sources"] = Array(writtenInOrder),
            ["cache_ttl_ms"] = cacheSet?.Cache?.Cache.TtlMs ?? 0,
            ["cache_used"] = op.UsesCache,
            ["usings"] = Array(HandlerUsings(solutionName, project, op, dapper)),
            ["minimal_result"] = results.Count == 1 ? results[0] : $"Results<{string.Join(", ", results)}>",
            ["endpoint_parameters"] = string.Join(", ", endpointParameters),
            ["controller_parameters"] = string.Join(", ", controllerParameters),
            ["handler_arguments"] = string.Join(", ", handlerArguments),
            ["fluent_validated"] = fluent,
        };
    }

    private static ScriptObject Queue(ConsumerTopologyIr topology) => new()
    {
        ["field"] = topology.Field,
        ["exchange"] = topology.Exchange,
        ["exchange_type"] = topology.ExchangeType,
        ["routing_key"] = topology.RoutingKey,
        ["queue"] = topology.Queue,
        ["delivery_limit"] = topology.DeliveryLimit,
        ["dead_letter"] = topology.DeadLetter ? "true" : "false",
        ["dead_letter_exchange"] = topology.DeadLetterExchange,
        ["dead_letter_queue"] = topology.DeadLetterQueue,
        ["max_length"] = topology.MaxLength,
        ["overflow"] = topology.Overflow,
        ["prefetch"] = topology.Prefetch,
    };

    private static ScriptObject Step(StepIr step, Dictionary<string, ScriptObject> sources, Dictionary<string, ScriptObject> clients, HashSet<string> written)
    {
        string Title(string variable) => (string)((ScriptObject)sources[variable]["database"]!)["title"]!;
        string description = step.Kind switch
        {
            "read" => $"read from {Title(step.Source!)}",
            "write" => $"write to {Title(step.Source!)}",
            "call" => step.Client!.External
                ? $"call {step.Client.TargetTitle}"
                : step.Called is { } called ? $"call {step.Client.TargetTitle} ({called.Name})" : $"call {step.Client.TargetTitle} (no operation chosen; nothing is generated)",
            "publish" => step.Outbox
                ? $"publish {step.Contract} to {step.Publish!.Exchange} through the outbox"
                : $"publish {step.Contract} to {step.Publish!.Exchange}",
            "cache-get" => $"read {step.Cache!.Cache.Title}",
            "cache-set" => $"write {step.Cache!.Cache.Title}",
            _ => step.Kind,
        };

        return new ScriptObject
        {
            ["kind"] = step.Kind,
            ["description"] = description,
            ["source"] = step.Source,
            ["source_written"] = step.Source is not null && written.Contains(step.Source),
            ["source_class"] = step.Source is null ? null : sources[step.Source]["class_name"],
            ["client"] = step.Client is null ? null : clients[step.Client.Variable],
            ["called"] = step.Called is null ? null : ClientOperation(step.Called),
            ["publish"] = step.Publish is null ? null : Publisher(step.Publish),
            ["contract"] = step.Contract,
            ["outbox"] = step.Outbox,
            ["flush_before"] = step.FlushBefore,
            ["returns_cached"] = step.ReturnsCached,
        };
    }

    private static IEnumerable<string> HandlerUsings(string solution, ProjectIr project, OperationIr op, bool dapper)
    {
        var system = new SortedSet<string>(StringComparer.Ordinal);
        var shared = new SortedSet<string>(StringComparer.Ordinal) { $"{solution}.Contracts" };
        var local = new SortedSet<string>(StringComparer.Ordinal);
        bool reads = op.Steps.Any(s => s.Kind == "read");
        if (op.UsesCache || op.Steps.Any(s => s.Kind == "write"))
        {
            system.Add("System.Text.Json");
        }

        if (dapper && op.UsedSources.Count > 0)
        {
            system.Add("System.Data.Common");
        }

        if (!dapper && (reads || op.Message?.Inbox == true))
        {
            system.Add("Microsoft.EntityFrameworkCore");
        }

        if (op.UsesCache)
        {
            system.Add("Microsoft.Extensions.Caching.Distributed");
        }

        if (op.Http is not null)
        {
            shared.Add($"{solution}.ServiceDefaults");
        }

        if (op.Message is not null || op.UsesPublisher)
        {
            shared.Add($"{solution}.Messaging");
        }

        if (op.UsedSources.Count > 0)
        {
            local.Add($"{project.Name}.Data");
        }

        if (op.UsedClients.Count > 0)
        {
            local.Add($"{project.Name}.Clients");
        }

        if (op.Steps.Any(s => s.Kind == "publish"))
        {
            local.Add($"{project.Name}.Messaging");
        }

        return [.. system, .. shared, .. local];
    }
}
