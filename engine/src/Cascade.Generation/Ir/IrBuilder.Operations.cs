using Cascade.Generation.Naming;

namespace Cascade.Generation.Ir;

internal sealed partial class IrBuilder
{
    private OperationIr BuildOperation(ComponentContext context, Operation operation)
    {
        string name = Names.Pascal(operation.Name);
        HttpTriggerIr? http = operation.Trigger is HttpTrigger h ? BuildHttpTrigger(h) : null;
        bool isGet = http?.Verb == "GET";
        string? response = operation.Trigger is HttpTrigger { ResponseContractId: { } responseId } ? _contracts[responseId].Name : null;

        var steps = new List<StepIr>();
        var written = new List<string>();
        var used = new List<string>();
        var clients = new List<string>();
        bool pendingWrites = false;
        bool canBeNotFound = false;
        foreach (OperationStep step in operation.Steps)
        {
            switch (step)
            {
                case QueryStep query when context.SourcesByEdge.TryGetValue(query.EdgeId, out DataSourceIr? source):
                    AddOnce(used, source.Variable);
                    if (query.Mode == QueryMode.Write)
                    {
                        AddOnce(written, source.Variable);
                        pendingWrites = true;
                        steps.Add(new StepIr { Kind = "write", Source = source.Variable });
                    }
                    else
                    {
                        canBeNotFound |= http?.KeyParameter is not null;
                        steps.Add(new StepIr { Kind = "read", Source = source.Variable });
                    }

                    break;
                case CallStep call when context.ClientsByEdge.TryGetValue(call.EdgeId, out HttpClientIr? client):
                    AddOnce(clients, client.Variable);
                    steps.Add(new StepIr
                    {
                        Kind = "call",
                        Client = client,
                        Called = call.OperationId is null ? null : client.Operations.FirstOrDefault(o => o.Name == CalledName(call.OperationId, client)),
                    });
                    break;
                case PublishStep publish when context.PublishersByEdge.TryGetValue(publish.EdgeId, out PublishTargetIr? target):
                    steps.Add(BuildPublish(context, operation, publish, target, written, used, ref pendingWrites));
                    break;
                case CacheGetStep cacheGet when context.CachesByEdge.TryGetValue(cacheGet.EdgeId, out CacheUseIr? cache):
                    steps.Add(new StepIr { Kind = "cache-get", Cache = cache, ReturnsCached = isGet && response is not null });
                    break;
                case CacheSetStep cacheSet when context.CachesByEdge.TryGetValue(cacheSet.EdgeId, out CacheUseIr? cache):
                    steps.Add(new StepIr { Kind = "cache-set", Cache = cache });
                    break;
                default:
                    Note($"Step {operation.Steps.ToList().IndexOf(step) + 1} of {context.Node.Name}.{operation.Name} uses edge {step.EdgeId}, which it cannot reach; the step is left out.", context.Node.Id);
                    break;
            }
        }

        MessageTriggerIr? message = null;
        if (operation.Trigger is MessageTrigger trigger
            && _document.Edges.OfType<ConsumeEdge>().FirstOrDefault(e => e.Id == trigger.EdgeId) is { } consume)
        {
            ContractIr contract = _contracts[trigger.ContractId];
            bool inbox = consume.Spec.Idempotency == ConsumerIdempotency.Inbox;
            string? inboxSource = inbox ? written.FirstOrDefault() ?? used.FirstOrDefault() ?? context.Sources.FirstOrDefault()?.Variable : null;
            if (inbox && inboxSource is null)
            {
                Note($"{context.Node.Name} records processed messages in an inbox, but has no database; {operation.Name} processes every delivery.", context.Node.Id);
                inbox = false;
            }

            if (inboxSource is not null && inbox)
            {
                context.InboxSources.Add(inboxSource);
                AddOnce(used, inboxSource);
            }

            message = new MessageTriggerIr
            {
                Contract = contract.Name,
                KeyProperty = contract.IdentityField?.Property,
                Topology = ConsumerTopology(context, consume),
                Inbox = inbox,
                InboxSource = inbox ? inboxSource : null,
            };
        }

        return new OperationIr
        {
            Id = operation.Id,
            Name = name,
            Kebab = Names.KebabFromPascal(name),
            Http = http,
            Message = message,
            Steps = steps,
            ResponseContract = response,
            CanBeNotFound = canBeNotFound,
            WrittenSources = written,
            UsedSources = used,
            UsedClients = clients,
            UsesPublisher = steps.Any(s => s is { Kind: "publish", Outbox: false }),
            UsesCache = steps.Any(s => s.Cache is not null),
        };
    }

    private StepIr BuildPublish(
        ComponentContext context,
        Operation operation,
        PublishStep publish,
        PublishTargetIr target,
        List<string> written,
        List<string> used,
        ref bool pendingWrites)
    {
        string contract = _contracts[publish.ContractId].Name;
        if (publish.Delivery == PublishDelivery.TransactionalOutbox)
        {
            // The outbox row must commit with the operation's writes, so it lives in the first
            // database the operation writes; without writes, in the component's first database.
            string? source = written.FirstOrDefault() ?? context.Sources.FirstOrDefault()?.Variable;
            if (source is not null)
            {
                context.OutboxSources.Add(source);
                AddOnce(used, source);
                pendingWrites = true;
                return new StepIr { Kind = "publish", Publish = target, Contract = contract, Outbox = true, Source = source };
            }

            Note($"{context.Node.Name}.{operation.Name} publishes through a transactional outbox, but the component has no database; it publishes directly.", context.Node.Id);
        }

        bool flush = pendingWrites;
        pendingWrites = false;
        return new StepIr { Kind = "publish", Publish = target, Contract = contract, FlushBefore = flush };
    }

    private HttpTriggerIr BuildHttpTrigger(HttpTrigger trigger)
    {
        string verb = Verb(trigger.Method);
        List<string> parameters = [.. trigger.Path.Split('/')
            .Where(s => s.StartsWith('{') && s.EndsWith('}'))
            .Select(s => s[1..^1])];
        return new HttpTriggerIr
        {
            Verb = verb,
            VerbPascal = string.Concat(verb[0].ToString(), verb[1..].ToLowerInvariant()),
            Path = trigger.Path,
            RouteParameters = parameters,
            RequestContract = trigger.RequestContractId is { } request ? _contracts[request].Name : null,
        };
    }

    private string? CalledName(string operationId, HttpClientIr client)
    {
        ServiceNode? target = _document.Nodes.OfType<ServiceNode>().FirstOrDefault(n => n.Slug == client.TargetSlug);
        return target?.Spec.Operations.FirstOrDefault(o => o.Id == operationId) is { } op ? Names.Pascal(op.Name) : null;
    }

    private static void AddOnce(List<string> list, string value)
    {
        if (!list.Contains(value, StringComparer.Ordinal))
        {
            list.Add(value);
        }
    }
}
