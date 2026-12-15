using Cascade.Generation.Ir;
using Cascade.Generation.Planning;
using Scriban.Runtime;

namespace Cascade.Generation.Dotnet;

internal sealed partial class ScriptModel
{
    private readonly Dictionary<string, ScriptObject> _projects = new(StringComparer.Ordinal);

    /// <summary>The template object of a project; built once, so every file of the project sees the same values.</summary>
    public ScriptObject ProjectModel(ProjectIr project) => _projects[project.Name];

    private ScriptObject Project(ProjectIr project)
    {
        bool dapper = project.Persistence == "dapper";
        Dictionary<string, ScriptObject> sources = project.DataSources.ToDictionary(s => s.Variable, s => DataSource(s, dapper), StringComparer.Ordinal);
        Dictionary<string, ScriptObject> clients = project.Clients.ToDictionary(c => c.Variable, Client, StringComparer.Ordinal);
        List<ScriptObject> operations = [.. project.Operations.Select(o => Operation(_solution.Name, project, o, sources, clients))];
        DataSourceIr? inboxSource = project.DataSources.FirstOrDefault(s => s.HasInbox);

        var model = new ScriptObject
        {
            ["name"] = project.Name,
            ["slug"] = project.Slug,
            ["title"] = project.Title,
            ["kind"] = project.Kind,
            ["replicas"] = project.Replicas,
            ["host_port"] = project.HostPort,
            ["api"] = project.Api,
            ["persistence"] = project.Persistence,
            ["validation"] = project.Validation,
            ["logging"] = project.Logging,
            ["package_references"] = Array(project.PackageReferences),
            ["uses_messaging"] = project.UsesMessaging,
            ["has_inbox"] = project.HasInbox,
            ["has_outbox"] = project.HasOutbox,
            ["needs_icu"] = project.NeedsIcu,
            ["runtime_image"] = _solution.Images.First(i => i.Id == (project.NeedsIcu ? "dotnet-aspnet-extra" : "dotnet-aspnet")).Reference,
            ["broker_connection"] = project.BrokerConnection,
            ["dapper_scripts"] = Array(dapper
                ? project.DataSources.Select(s => new ScriptObject
                {
                    ["path"] = $"Data/Migrations/{s.Name}/0001_create_tables.sql",
                    ["resource"] = $"{s.Name}/0001_create_tables.sql",
                })
                : []),
            ["validated_contracts"] = Array(project.ValidatedContracts.Select(c => _contracts[c.Name])),
            ["data_sources"] = Array(project.DataSources.Select(s => sources[s.Variable])),
            ["inbox_source"] = inboxSource is null ? null : sources[inboxSource.Variable],
            ["caches"] = Array(project.Caches.Select(c => new ScriptObject
            {
                ["cache"] = Cache(c.Cache),
                ["key_prefix"] = c.KeyPrefix,
            })),
            ["clients"] = Array(project.Clients.Select(c => clients[c.Variable])),
            ["publishers"] = Array(project.Publishers.Select(Publisher)),
            ["http_operations"] = Array(operations.Where(o => o["http"] is not null)),
            ["message_operations"] = Array(operations.Where(o => o["message"] is not null)),
            ["routes"] = Array(project.Routes.Select(r => new ScriptObject
            {
                ["route_id"] = r.RouteId,
                ["cluster_id"] = r.ClusterId,
                ["path"] = r.Path,
                ["verb"] = r.Verb,
            })),
            ["clusters"] = Array(project.Clusters.Select(c => new ScriptObject
            {
                ["cluster_id"] = c.ClusterId,
                ["address"] = c.Address,
                ["activity_timeout_ms"] = c.ActivityTimeoutMs,
                ["activity_timeout"] = TimeSpan.FromMilliseconds(c.ActivityTimeoutMs).ToString(@"hh\:mm\:ss\.fff", System.Globalization.CultureInfo.InvariantCulture),
            })),
            ["rate_limit"] = project.RateLimit is { } limit
                ? new ScriptObject { ["permits_per_second"] = limit.PermitsPerSecond, ["burst"] = limit.Burst }
                : null,
            ["dockerfile_projects"] = Array(DockerfileProjects(project).Select(path => new ScriptObject
            {
                ["file"] = path,
                ["directory"] = path[..(path.LastIndexOf('/') + 1)],
            })),
            ["program_usings"] = Array(ProgramUsings(_solution.Name, project)),
            ["endpoint_usings"] = Array(EndpointUsings(_solution.Name, project)),
        };
        _projects[project.Name] = model;
        return model;
    }

    /// <summary>Project files the Dockerfile copies before restoring: the component and every project it references.</summary>
    private IEnumerable<string> DockerfileProjects(ProjectIr project)
    {
        string Shared(string suffix) => $"src/{_solution.Name}{suffix}/{_solution.Name}{suffix}.csproj";
        if (project.Kind != "gateway")
        {
            yield return Shared(DotnetPackagePlanner.ContractsSuffix);
            if (project.UsesMessaging)
            {
                yield return Shared(DotnetPackagePlanner.MessagingSuffix);
            }
        }

        yield return Shared(DotnetPackagePlanner.DefaultsSuffix);
        yield return $"src/{project.Name}/{project.Name}.csproj";
    }

    private static ScriptObject DataSource(DataSourceIr source, bool dapper)
    {
        TableNamesIr t = source.Tables;
        bool postgres = source.Database.IsPostgres;
        string Table(string name) => postgres ? $"{source.Schema}.{name}" : $"[{source.Schema}].[{name}]";
        string Column(string name) => postgres ? name : $"[{name}]";
        var q = new ScriptObject
        {
            ["records"] = Table(t.Records),
            ["outbox"] = Table(t.Outbox),
            ["inbox"] = Table(t.Inbox),
            ["migrations"] = Table(t.MigrationsTable),
            ["id"] = Column(t.Id),
            ["key"] = Column(t.Key),
            ["operation"] = Column(t.Operation),
            ["payload"] = Column(t.Payload),
            ["created_at"] = Column(t.CreatedAt),
            ["message_id"] = Column(t.MessageId),
            ["exchange"] = Column(t.Exchange),
            ["routing_key"] = Column(t.RoutingKey),
            ["message_type"] = Column(t.MessageType),
            ["dispatched_at"] = Column(t.DispatchedAt),
            ["consumer"] = Column(t.Consumer),
            ["processed_at"] = Column(t.ProcessedAt),
            ["script_name"] = Column(t.ScriptName),
            ["applied_at"] = Column(t.AppliedAt),
            // KEY is a reserved word in T-SQL, so its alias is bracketed there; Dapper matches the
            // alias to the Key property ignoring case.
            ["key_alias"] = postgres ? "Key" : "[Key]",
            ["top1"] = postgres ? string.Empty : "TOP (1) ",
            ["limit1"] = postgres ? " LIMIT 1" : string.Empty,
            ["top_n"] = postgres ? string.Empty : "TOP (@Count) ",
            ["limit_n"] = postgres ? " LIMIT @Count" : string.Empty,
            ["top_batch"] = postgres ? string.Empty : "TOP (@BatchSize) ",
            ["limit_batch"] = postgres ? " LIMIT @BatchSize FOR UPDATE SKIP LOCKED" : string.Empty,
            ["lock_hint"] = postgres ? string.Empty : " WITH (UPDLOCK, READPAST, ROWLOCK)",
        };

        return new ScriptObject
        {
            ["class_name"] = source.ClassName,
            ["name"] = source.Name,
            ["variable"] = source.Variable,
            ["connection_name"] = source.ConnectionName,
            ["schema"] = source.Schema,
            ["has_outbox"] = source.HasOutbox,
            ["has_inbox"] = source.HasInbox,
            ["database"] = new ScriptObject
            {
                ["slug"] = source.Database.Slug,
                ["title"] = source.Database.Title,
                ["is_postgres"] = postgres,
                ["database_name"] = source.Database.DatabaseName,
            },
            ["tables"] = new ScriptObject
            {
                ["records"] = t.Records,
                ["outbox"] = t.Outbox,
                ["inbox"] = t.Inbox,
                ["id"] = t.Id,
                ["key"] = t.Key,
                ["operation"] = t.Operation,
                ["payload"] = t.Payload,
                ["created_at"] = t.CreatedAt,
                ["message_id"] = t.MessageId,
                ["exchange"] = t.Exchange,
                ["routing_key"] = t.RoutingKey,
                ["message_type"] = t.MessageType,
                ["dispatched_at"] = t.DispatchedAt,
                ["consumer"] = t.Consumer,
                ["processed_at"] = t.ProcessedAt,
                ["ef_history"] = t.EfHistory,
            },
            ["data_source_factory"] = !dapper ? string.Empty : postgres ? "NpgsqlDataSource.Create" : "SqlClientFactory.Instance.CreateDataSource",
            ["q"] = q,
        };
    }

    private static ScriptObject Client(HttpClientIr client) => new()
    {
        ["class_name"] = client.ClassName,
        ["variable"] = client.Variable,
        ["config_key"] = client.External ? client.EnvironmentVariable : $"{client.ConfigSection}:BaseUrl",
        ["environment_variable"] = client.EnvironmentVariable,
        ["external"] = client.External,
        ["target_slug"] = client.TargetSlug,
        ["target_title"] = client.TargetTitle,
        ["operations"] = Array(client.Operations.Select(ClientOperation)),
        ["resilience"] = new ScriptObject
        {
            ["total_timeout_ms"] = client.Resilience.TotalTimeoutMs,
            ["attempt_timeout_ms"] = client.Resilience.AttemptTimeoutMs,
            ["retry"] = client.Resilience.Retry,
            ["retry_attempts"] = client.Resilience.RetryAttempts,
            ["backoff_type"] = client.Resilience.BackoffType,
            ["retry_delay_ms"] = client.Resilience.RetryDelayMs,
            ["retry_max_delay_ms"] = client.Resilience.RetryMaxDelayMs,
            ["jitter"] = client.Resilience.Jitter ? "true" : "false",
            ["circuit_breaker"] = client.Resilience.CircuitBreaker,
            ["failure_ratio"] = client.Resilience.FailureRatio,
            ["minimum_throughput"] = client.Resilience.MinimumThroughput,
            ["sampling_duration_ms"] = client.Resilience.SamplingDurationMs,
            ["break_duration_ms"] = client.Resilience.BreakDurationMs,
        },
    };

    private static ScriptObject ClientOperation(ClientOperationIr call) => new()
    {
        ["name"] = call.Name,
        ["verb"] = call.Verb,
        ["verb_pascal"] = call.VerbPascal,
        ["path"] = call.Path,
        ["uri_expression"] = call.UriExpression,
        ["has_route_parameters"] = call.HasRouteParameters,
        ["request_contract"] = call.RequestContract,
        ["response_contract"] = call.ResponseContract,
    };

    private static ScriptObject Publisher(PublishTargetIr publisher) => new()
    {
        ["field"] = publisher.Field,
        ["exchange"] = publisher.Exchange,
        ["exchange_type"] = publisher.ExchangeType,
        ["routing_key"] = publisher.RoutingKey,
    };

    private static IEnumerable<string> ProgramUsings(string solution, ProjectIr project)
    {
        var usings = new SortedSet<string>(StringComparer.Ordinal);
        bool dapper = project.Persistence == "dapper";
        if (project.Clients.Count > 0)
        {
            usings.Add("Microsoft.Extensions.Http.Resilience");
            usings.Add("Microsoft.Extensions.Options");
            usings.Add("Polly");
            usings.Add($"{project.Name}.Clients");
        }

        if (project.DataSources.Count > 0)
        {
            usings.Add($"{project.Name}.Data");
            if (dapper)
            {
                usings.Add("Microsoft.Extensions.Diagnostics.HealthChecks");
                if (project.DataSources.Any(s => s.Database.IsPostgres))
                {
                    usings.Add("Npgsql");
                }

                if (project.DataSources.Any(s => !s.Database.IsPostgres))
                {
                    usings.Add("Microsoft.Data.SqlClient");
                }
            }
        }

        if (project.Logging == "serilog")
        {
            usings.Add("Serilog");
            usings.Add("Serilog.Formatting.Compact");
        }

        if (project.Validation == "fluentvalidation" && project.ValidatedContracts.Count > 0)
        {
            usings.Add("FluentValidation");
            usings.Add($"{project.Name}.Validation");
            usings.Add($"{solution}.Contracts");
        }

        if (project.Operations.Count > 0)
        {
            usings.Add($"{project.Name}.Operations");
        }

        if (project.MessageOperations.Any())
        {
            usings.Add($"{solution}.Contracts");
        }

        if (project.UsesMessaging)
        {
            usings.Add($"{solution}.Messaging");
            usings.Add($"{project.Name}.Messaging");
        }

        if (project.Kind == "service" && project.Api != "controllers")
        {
            usings.Add($"{project.Name}.Endpoints");
        }

        if (project.HasInbox)
        {
            usings.Add($"{project.Name}.Endpoints");
        }

        usings.Add($"{solution}.ServiceDefaults");
        return usings.OrderBy(u => u.StartsWith(project.Name + ".", StringComparison.Ordinal) ? 2 : u.StartsWith(solution + ".", StringComparison.Ordinal) ? 1 : 0)
            .ThenBy(u => u, StringComparer.Ordinal);
    }

    private static List<string> EndpointUsings(string solution, ProjectIr project)
    {
        var usings = new List<string>();
        if (project.Api == "controllers")
        {
            usings.Add("Microsoft.AspNetCore.Mvc");
        }
        else
        {
            usings.Add("Microsoft.AspNetCore.Http.HttpResults");
        }

        if (project.Validation == "fluentvalidation" && project.ValidatedContracts.Count > 0)
        {
            usings.Add("FluentValidation");
        }

        usings.Add($"{solution}.Contracts");
        usings.Add($"{solution}.ServiceDefaults");
        usings.Add($"{project.Name}.Operations");
        return usings;
    }
}
