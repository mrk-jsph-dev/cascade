using Cascade.Catalog;
using Cascade.Catalog.Resolution;
using Cascade.Generation.Naming;
using Cascade.Generation.Pipeline;
using Cascade.Generation.Planning;

namespace Cascade.Generation.Ir;

/// <summary>
/// Builds the <see cref="SolutionIr"/> of a document whose validation and compatibility checks
/// passed. Every name templates print is derived here, once, so templates stay free of naming logic.
/// </summary>
/// <remarks>
/// Values the model allows but generated libraries reject (Polly option minimums, for example)
/// are adjusted to the nearest accepted value and reported as <see cref="GenerationNote"/>s, so
/// nothing is changed silently.
/// </remarks>
internal sealed partial class IrBuilder
{
    // Host ports published on 127.0.0.1 by the Compose file. Each kind gets its own range so ports
    // stay stable when components of another kind are added.
    private const int GatewayPort = 8080;
    private const int ComponentPortBase = 5101;
    private const int PostgresPortBase = 15432;
    private const int SqlServerPortBase = 11433;
    private const int AmqpPortBase = 5672;
    private const int ManagementPortBase = 15672;
    private const int CachePortBase = 16379;

    private readonly CascadeDocument _document;
    private readonly CatalogSet _catalog;
    private readonly IReadOnlyList<NodeProfile> _profiles;
    private readonly IReadOnlyList<PlannedProject> _plan;
    private readonly List<GenerationNote> _notes;
    private readonly Dictionary<string, ContractIr> _contracts = new(StringComparer.Ordinal);
    private readonly Dictionary<string, DatabaseIr> _databases = new(StringComparer.Ordinal);
    private readonly Dictionary<string, BrokerIr> _brokers = new(StringComparer.Ordinal);
    private readonly Dictionary<string, CacheIr> _caches = new(StringComparer.Ordinal);

    private IrBuilder(CascadeDocument document, CatalogSet catalog, IReadOnlyList<NodeProfile> profiles, IReadOnlyList<PlannedProject> plan, List<GenerationNote> notes)
    {
        _document = document;
        _catalog = catalog;
        _profiles = profiles;
        _plan = plan;
        _notes = notes;
    }

    /// <summary>Builds the IR; adjustments are appended to <paramref name="notes"/>.</summary>
    public static SolutionIr Build(
        CascadeDocument document,
        CatalogSet catalog,
        IReadOnlyList<NodeProfile> profiles,
        IReadOnlyList<PlannedProject> plan,
        IReadOnlyList<(string PackageId, string Version)> centralVersions,
        IReadOnlyList<string> coveringProfiles,
        string generatorVersion,
        List<GenerationNote> notes)
    {
        var builder = new IrBuilder(document, catalog, profiles, plan, notes);
        return builder.BuildSolution(centralVersions, coveringProfiles, generatorVersion);
    }

    private SolutionIr BuildSolution(IReadOnlyList<(string PackageId, string Version)> centralVersions, IReadOnlyList<string> coveringProfiles, string generatorVersion)
    {
        string slug = DotnetPackagePlanner.SolutionSlug(_document);
        BuildContracts();
        BuildInfrastructure();
        List<ProjectIr> projects = BuildProjects();
        return new SolutionIr
        {
            Name = Names.FromSlug(slug),
            Slug = slug,
            Title = _document.Name,
            Description = _document.Description,
            GeneratorVersion = generatorVersion,
            CatalogVersion = _catalog.Dependencies.CatalogVersion,
            AdvisorySnapshotDate = _catalog.Dependencies.AdvisorySnapshotDate,
            Framework = _catalog.Dependencies.RecommendedFramework,
            Include = _document.Implementation.Global.Include,
            Contracts = [.. _document.Contracts.Select(c => _contracts[c.Id])],
            Projects = projects,
            Databases = [.. _databases.Values.OrderBy(d => NodeIndex(d.NodeId))],
            Brokers = [.. _brokers.Values.OrderBy(b => NodeIndex(b.NodeId))],
            Caches = [.. _caches.Values.OrderBy(c => NodeIndex(c.NodeId))],
            Externals = [.. _document.Nodes.OfType<ExternalNode>().Select(e => new ExternalIr
            {
                NodeId = e.Id,
                Slug = e.Slug,
                Title = e.Name,
                EnvironmentVariable = e.Spec.BaseUrlEnvVar,
            })],
            Packages = [.. centralVersions.Select(v => new CentralPackageIr(v.PackageId, v.Version))],
            Images = _catalog.Dependencies.Images,
            Tools = _catalog.Dependencies.Tools,
            Verification = [.. coveringProfiles
                .Select(id => _catalog.Dependencies.Profiles.First(p => p.Id == id))
                .Select(p => (p.Label, p.VerifiedOn))],
        };
    }

    private List<ProjectIr> BuildProjects()
    {
        var projects = new List<ProjectIr>();
        int componentIndex = 0;
        int gatewayIndex = 0;
        foreach (NodeProfile profile in _profiles)
        {
            Node node = Node(profile.NodeId);
            PlannedProject planned = _plan.First(p => p.NodeId == node.Id);
            int port = node is GatewayNode ? GatewayPort + gatewayIndex++ : ComponentPortBase + componentIndex++;
            projects.Add(node switch
            {
                GatewayNode gateway => BuildGateway(gateway, profile, planned, port),
                ServiceNode service => BuildComponent(service, service.Spec.Operations, service.Spec.Resilience, service.Spec.Replicas, service.Spec.Concurrency, profile, planned, port),
                WorkerNode worker => BuildComponent(worker, worker.Spec.Operations, worker.Spec.Resilience, worker.Spec.Replicas, worker.Spec.Concurrency, profile, planned, port),
                _ => throw new InvalidOperationException($"Node {node.Id} does not become a project."),
            });
        }

        return projects;
    }

    private ProjectIr BuildGateway(GatewayNode gateway, NodeProfile profile, PlannedProject planned, int port)
    {
        var routes = new List<GatewayRouteIr>();
        var clusters = new List<GatewayClusterIr>();
        foreach (HttpEdge edge in _document.Edges.OfType<HttpEdge>().Where(e => e.Source.NodeId == gateway.Id))
        {
            if (Node(edge.Target.NodeId) is not ServiceNode target)
            {
                continue;
            }

            if (clusters.All(c => c.ClusterId != target.Slug))
            {
                clusters.Add(new GatewayClusterIr(target.Slug, $"http://{target.Slug}:8080/", edge.Spec.TimeoutMs ?? 0));
            }

            foreach (Operation operation in target.Spec.Operations)
            {
                if (operation.Trigger is HttpTrigger http)
                {
                    routes.Add(new GatewayRouteIr($"{target.Slug}-{Names.KebabFromPascal(Names.Pascal(operation.Name))}", target.Slug, http.Path, Verb(http.Method)));
                }
            }
        }

        return new ProjectIr
        {
            NodeId = gateway.Id,
            Kind = "gateway",
            Slug = gateway.Slug,
            Name = Names.FromSlug(gateway.Slug),
            Title = gateway.Name,
            Replicas = 1,
            HostPort = port,
            Api = string.Empty,
            Persistence = string.Empty,
            Validation = string.Empty,
            Logging = profile.OptionFor("logging") ?? "builtin",
            Operations = [],
            Clients = [],
            Publishers = [],
            DataSources = [],
            Caches = [],
            Routes = routes,
            Clusters = clusters,
            RateLimit = gateway.Spec.RateLimit is { } limit ? new GatewayRateLimitIr(limit.PermitsPerSecond, Math.Max(limit.Burst, 1)) : null,
            PackageReferences = planned.Packages,
            ValidatedContracts = [],
        };
    }

    private ProjectIr BuildComponent(
        Node node,
        IReadOnlyList<Operation> operations,
        ResiliencePolicy resilience,
        int replicas,
        int concurrency,
        NodeProfile profile,
        PlannedProject planned,
        int port)
    {
        string persistence = profile.OptionFor("persistence") ?? "efcore";
        var context = new ComponentContext(node, persistence, Math.Max(concurrency, 1));
        BuildDataSources(context);
        BuildCaches(context);
        BuildClients(context, resilience);
        BuildPublishers(context);
        List<OperationIr> built = [.. operations.Select(o => BuildOperation(context, o))];
        List<string> brokers = [.. context.Publishers.Select(p => p.BrokerSlug)
            .Concat(built.Select(o => o.Message?.Topology.BrokerSlug).OfType<string>())
            .Distinct(StringComparer.Ordinal)];
        if (brokers.Count > 1)
        {
            Note($"{node.Name} uses several brokers; generated code connects to the first ({brokers[0]}) for all of its channels.", node.Id);
        }


        List<DataSourceIr> sources = [.. context.Sources.Select(s => s with
        {
            HasOutbox = context.OutboxSources.Contains(s.Variable),
            HasInbox = context.InboxSources.Contains(s.Variable),
        })];
        List<ContractIr> validated = [.. built
            .Select(o => o.Http?.RequestContract)
            .OfType<string>()
            .Distinct(StringComparer.Ordinal)
            .Select(name => _contracts.Values.First(c => c.Name == name))];

        return new ProjectIr
        {
            NodeId = node.Id,
            Kind = node is ServiceNode ? "service" : "worker",
            Slug = node.Slug,
            Name = Names.FromSlug(node.Slug),
            Title = node.Name,
            Replicas = replicas,
            HostPort = port,
            Api = profile.OptionFor("api") ?? string.Empty,
            Persistence = sources.Count > 0 ? persistence : string.Empty,
            Validation = profile.OptionFor("validation") ?? string.Empty,
            Logging = profile.OptionFor("logging") ?? "builtin",
            Operations = built,
            Clients = context.Clients,
            Publishers = context.Publishers,
            DataSources = sources,
            Caches = context.Caches,
            Routes = [],
            Clusters = [],
            PackageReferences = planned.Packages,
            ValidatedContracts = validated,
            BrokerConnection = brokers.Count > 0 ? _brokers.Values.First(b => b.Slug == brokers[0]).ConnectionName : null,
        };
    }

    private Node Node(string id) => _document.Nodes.First(n => n.Id == id);

    private int NodeIndex(string id)
    {
        for (int i = 0; i < _document.Nodes.Count; i++)
        {
            if (_document.Nodes[i].Id == id)
            {
                return i;
            }
        }

        return int.MaxValue;
    }

    private void Note(string message, string? nodeId) => _notes.Add(new GenerationNote(message, nodeId));

    private static string Verb(HttpVerb verb) => verb switch
    {
        HttpVerb.Get => "GET",
        HttpVerb.Post => "POST",
        HttpVerb.Put => "PUT",
        HttpVerb.Patch => "PATCH",
        HttpVerb.Delete => "DELETE",
        _ => throw new ArgumentOutOfRangeException(nameof(verb), verb, null),
    };

    /// <summary>Per-component state collected while its data sources, clients and operations are built.</summary>
    private sealed class ComponentContext(Node node, string persistence, int concurrency)
    {
        public Node Node { get; } = node;
        public string Persistence { get; } = persistence;
        public int Concurrency { get; } = concurrency;
        public List<DataSourceIr> Sources { get; } = [];
        public Dictionary<string, DataSourceIr> SourcesByEdge { get; } = new(StringComparer.Ordinal);
        public List<CacheUseIr> Caches { get; } = [];
        public Dictionary<string, CacheUseIr> CachesByEdge { get; } = new(StringComparer.Ordinal);
        public List<HttpClientIr> Clients { get; } = [];
        public Dictionary<string, HttpClientIr> ClientsByEdge { get; } = new(StringComparer.Ordinal);
        public List<PublishTargetIr> Publishers { get; } = [];
        public Dictionary<string, PublishTargetIr> PublishersByEdge { get; } = new(StringComparer.Ordinal);
        public HashSet<string> OutboxSources { get; } = new(StringComparer.Ordinal);
        public HashSet<string> InboxSources { get; } = new(StringComparer.Ordinal);
    }
}
