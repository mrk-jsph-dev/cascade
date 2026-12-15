using Cascade.Generation.Ir;
using Cascade.Generation.Naming;
using Scriban.Runtime;

namespace Cascade.Generation.Dotnet;

internal sealed partial class ScriptModel
{
    private const string StubsService = "external-stubs";

    private ScriptObject ComposeProject(ProjectIr project)
    {
        var environment = new List<(string Key, string Value)> { ("ASPNETCORE_ENVIRONMENT", "Development") };
        if (_solution.Include.OpenTelemetry)
        {
            environment.Add(("OTEL_SERVICE_NAME", project.Slug));
            environment.Add(("OTEL_EXPORTER_OTLP_ENDPOINT", "http://aspire-dashboard:18889"));
        }

        var connections = project.DataSources.Select(s => ($"ConnectionStrings__{s.ConnectionName}", ConnectionString(s))).ToList();
        environment.AddRange(connections);
        var depends = new List<string>();
        depends.AddRange(project.DataSources.Select(s => s.Database.Slug).Distinct(StringComparer.Ordinal));

        if (project.BrokerConnection is { } broker)
        {
            BrokerIr target = _solution.Brokers.First(b => b.ConnectionName == broker);
            environment.Add(($"ConnectionStrings__{broker}", $"amqp://${{RABBITMQ_USER}}:${{RABBITMQ_PASSWORD}}@{target.Slug}:5672/"));
            depends.Add(target.Slug);
        }

        if (project.Caches.Count > 0)
        {
            CacheIr cache = project.Caches[0].Cache;
            environment.Add(($"ConnectionStrings__{cache.ConnectionName}", $"{cache.Slug}:6379"));
            depends.Add(cache.Slug);
        }

        foreach (HttpClientIr client in project.Clients)
        {
            environment.Add((client.EnvironmentVariable, client.ComposeBaseUrl));
            depends.Add(client.External ? StubsService : client.TargetSlug);
        }

        // Environment variables outrank appsettings.Development.json, whose localhost addresses are
        // for running a component with dotnet run beside the stack.
        foreach (GatewayClusterIr cluster in project.Clusters)
        {
            environment.Add(($"ReverseProxy__Clusters__{cluster.ClusterId}__Destinations__primary__Address", cluster.Address));
            depends.Add(cluster.ClusterId);
        }

        return new ScriptObject
        {
            ["name"] = project.Name,
            ["slug"] = project.Slug,
            ["host_port"] = project.HostPort,
            ["environment"] = Environment(environment),
            ["depends"] = Array(depends.Distinct(StringComparer.Ordinal)),
            ["migrate"] = project.DataSources.Count > 0,
            ["migrate_environment"] = Environment([("ASPNETCORE_ENVIRONMENT", "Development"), .. connections]),
            ["migrate_depends"] = Array(project.DataSources.Select(s => s.Database.Slug).Distinct(StringComparer.Ordinal)),
        };
    }

    private static ScriptArray Environment(IEnumerable<(string Key, string Value)> entries) =>
        Array(entries.Select(e => new ScriptObject { ["key"] = e.Key, ["value"] = Escape.YamlString(e.Value) }));

    /// <summary>
    /// Connection string inside the Compose network. Credentials are Compose variables from .env,
    /// substituted when the stack starts, so no secret is written to a generated file. The pool
    /// size is the architecture's connections per replica.
    /// </summary>
    /// <remarks>
    /// Npgsql's GSS Encryption Mode defaults to Prefer, under which opening a connection can load the
    /// system GSSAPI library (libgssapi_krb5). Chiseled runtime images do not contain it, and .NET's
    /// native security shim then ends the process ("Cannot load library libgssapi_krb5.so.2"). The
    /// local stack authenticates with passwords, so GSS encryption is disabled.
    /// </remarks>
    private static string ConnectionString(DataSourceIr source) => source.Database.IsPostgres
        ? $"Host={source.Database.Slug};Database={source.Database.DatabaseName};Username=${{POSTGRES_USER}};Password=${{POSTGRES_PASSWORD}};Maximum Pool Size={source.Database.PoolSize};GSS Encryption Mode=Disable"
        // TrustServerCertificate: the development container presents a self-signed certificate.
        : $"Server={source.Database.Slug};Database={source.Database.DatabaseName};User Id=sa;Password=${{MSSQL_SA_PASSWORD}};Encrypt=true;TrustServerCertificate=true;Max Pool Size={source.Database.PoolSize}";

    /// <summary>
    /// Smoke-test plan: every gateway route, and every inbox a request through the gateway
    /// eventually reaches. Reachability follows calls to services and messages from publishing
    /// operations to the queues bound to the same exchange, until nothing new is reached.
    /// </summary>
    private (ScriptArray Routes, ScriptArray Inboxes) Smoke()
    {
        var routes = new ScriptArray();
        var reached = new HashSet<(string Project, string Operation)>();
        var pending = new Queue<(ProjectIr Project, OperationIr Operation)>();
        foreach (ProjectIr gateway in _solution.Projects.Where(p => p.Kind == "gateway"))
        {
            foreach (GatewayRouteIr route in gateway.Routes)
            {
                ProjectIr target = _solution.Projects.First(p => p.Slug == route.ClusterId);
                OperationIr? op = target.HttpOperations.FirstOrDefault(o => o.Http!.Path == route.Path && o.Http.Verb == route.Verb);
                if (op is null)
                {
                    continue;
                }

                string name = $"{target.Name}{op.Name}";
                routes.Add(new ScriptObject
                {
                    ["name"] = name,
                    ["test_name"] = $"{op.Name}_on_{target.Name}_responds_through_the_gateway",
                    ["verb"] = route.Verb,
                    ["verb_pascal"] = op.Http!.VerbPascal,
                    ["path"] = route.Path,
                    // Braces doubled: the path appears inside an interpolated assertion message.
                    ["path_in_interpolation"] = route.Path.Replace("{", "{{", StringComparison.Ordinal).Replace("}", "}}", StringComparison.Ordinal),
                    ["uri_expression"] = RelativeUri(route.Path),
                    ["request_contract"] = op.Http.RequestContract,
                    ["expects_success"] = op.Http.KeyParameter is null,
                });
                if (op.Http.KeyParameter is null && reached.Add((target.Name, op.Name)))
                {
                    pending.Enqueue((target, op));
                }
            }
        }

        while (pending.TryDequeue(out (ProjectIr Project, OperationIr Operation) current))
        {
            foreach (StepIr step in current.Operation.Steps)
            {
                if (step is { Kind: "call", Called: { } called, Client.External: false })
                {
                    ProjectIr target = _solution.Projects.First(p => p.Slug == step.Client!.TargetSlug);
                    if (target.Operations.FirstOrDefault(o => o.Name == called.Name) is { } op && reached.Add((target.Name, op.Name)))
                    {
                        pending.Enqueue((target, op));
                    }
                }
                else if (step is { Kind: "publish", Publish: { } publish })
                {
                    foreach (ProjectIr project in _solution.Projects)
                    {
                        foreach (OperationIr op in project.MessageOperations.Where(o => o.Message!.Topology.Exchange == publish.Exchange && o.Message.Topology.BrokerSlug == publish.BrokerSlug))
                        {
                            if (reached.Add((project.Name, op.Name)))
                            {
                                pending.Enqueue((project, op));
                            }
                        }
                    }
                }
            }
        }

        var inboxes = new ScriptArray();
        foreach (ProjectIr project in _solution.Projects.Where(p => p.HasInbox))
        {
            if (project.MessageOperations.Any(o => o.Message!.Inbox && reached.Contains((project.Name, o.Name))))
            {
                inboxes.Add(new ScriptObject { ["port"] = project.HostPort, ["title"] = project.Title });
            }
        }

        return (routes, inboxes);
    }

    /// <summary>/orders/{orderId} → the body of an interpolated string: orders/{Uri.EscapeDataString(id.ToString())}.</summary>
    private static string RelativeUri(string path) => string.Join('/', path.TrimStart('/').Split('/').Select(segment =>
        segment.StartsWith('{') && segment.EndsWith('}') ? "{Uri.EscapeDataString(id.ToString())}" : segment));
}
