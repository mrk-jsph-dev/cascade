using System.Globalization;
using Cascade.Catalog.Data;
using Cascade.Generation.Ir;
using Cascade.Generation.Pipeline;
using Cascade.Generation.Planning;
using Scriban.Runtime;

namespace Cascade.Generation.Dotnet;

/// <summary>
/// Converts the IR into the <see cref="ScriptObject"/> trees templates read. Every member is set
/// explicitly (null where absent), because templates render with strict variables and Scriban
/// never imports CLR members by reflection. Values derived per profile, such as handler
/// signatures and using lists, are computed here so templates only print them.
/// </summary>
internal sealed partial class ScriptModel
{
    private readonly SolutionIr _solution;
    private readonly IReadOnlyList<GenerationNote> _notes;
    private readonly Dictionary<string, ScriptObject> _contracts = new(StringComparer.Ordinal);

    public ScriptModel(SolutionIr solution, IReadOnlyList<GenerationNote> notes)
    {
        _solution = solution;
        _notes = notes;
        foreach (ContractIr contract in solution.Contracts)
        {
            _contracts[contract.Name] = Contract(contract);
        }

        Solution = BuildSolution();
    }

    /// <summary>The solution object, shared by every template as <c>solution</c>.</summary>
    public ScriptObject Solution { get; }

    /// <summary>Creates a template root holding the solution and the given named objects.</summary>
    public ScriptObject Root(params (string Name, object? Value)[] members)
    {
        var root = new ScriptObject { ["solution"] = Solution };
        foreach ((string name, object? value) in members)
        {
            root[name] = value;
        }

        return root;
    }

    public ScriptObject ContractModel(ContractIr contract) => _contracts[contract.Name];

    private ScriptObject BuildSolution()
    {
        DependencyCatalogImages images = new(_solution.Images);
        ProjectIr? gateway = _solution.Projects.FirstOrDefault(p => p.Kind == "gateway");
        var solution = new ScriptObject
        {
            ["name"] = _solution.Name,
            ["slug"] = _solution.Slug,
            ["title"] = _solution.Title,
            ["description"] = _solution.Description,
            ["generator_version"] = _solution.GeneratorVersion,
            ["catalog_version"] = _solution.CatalogVersion,
            ["advisory_snapshot_date"] = _solution.AdvisorySnapshotDate,
            ["framework"] = new ScriptObject
            {
                ["id"] = _solution.Framework.Id,
                ["sdk_version"] = _solution.Framework.SdkVersion,
                ["sdk_roll_forward"] = _solution.Framework.SdkRollForward,
            },
            ["framework_short"] = _solution.Framework.Id.Replace("net", string.Empty, StringComparison.Ordinal).Split('.')[0],
            ["include"] = new ScriptObject
            {
                ["tests"] = _solution.Include.Tests,
                ["open_telemetry"] = _solution.Include.OpenTelemetry,
                ["ci"] = _solution.Include.Ci,
                ["dev_container"] = _solution.Include.DevContainer,
                ["docs"] = _solution.Include.Docs,
                ["sample_seed"] = _solution.Include.SampleSeed,
            },
            ["contracts"] = Array(_solution.Contracts.Select(c => _contracts[c.Name])),
            ["databases"] = Array(_solution.Databases.Select(Database)),
            ["brokers"] = Array(_solution.Brokers.Select(b => new ScriptObject
            {
                ["slug"] = b.Slug,
                ["title"] = b.Title,
                ["amqp_host_port"] = b.AmqpHostPort,
                ["management_host_port"] = b.ManagementHostPort,
            })),
            ["caches"] = Array(_solution.Caches.Select(Cache)),
            ["externals"] = Array(_solution.Externals.Select(e => new ScriptObject
            {
                ["slug"] = e.Slug,
                ["title"] = e.Title,
                ["environment_variable"] = e.EnvironmentVariable,
            })),
            ["packages"] = Array(_solution.Packages.Select(p => new ScriptObject { ["id"] = p.Id, ["version"] = p.Version })),
            ["image_sdk"] = images.Reference("dotnet-sdk"),
            ["image_aspnet"] = images.Reference("dotnet-aspnet"),
            ["image_postgres"] = images.Reference("postgres"),
            ["image_sqlserver"] = images.Reference("sqlserver"),
            ["image_rabbitmq"] = images.Reference("rabbitmq"),
            ["image_valkey"] = images.Reference("valkey"),
            ["image_aspire"] = images.Reference("aspire-dashboard"),
            ["image_devcontainer"] = images.Reference("devcontainer"),
            ["used_images"] = Array(UsedImages().Select(i => new ScriptObject { ["image"] = i.Image, ["tag"] = i.Tag })),
            ["ef_tool"] = Tool(_solution.Tools.First(t => t.Id == "dotnet-ef")),
            ["uses_postgres"] = _solution.UsesPostgres,
            ["uses_sql_server"] = _solution.UsesSqlServer,
            ["uses_ef_core"] = _solution.UsesEfCore,
            ["ef_migration_checks"] = Array(_solution.Projects
                .Where(p => p.Persistence == "efcore")
                .SelectMany(p => p.DataSources.Select(s => new ScriptObject { ["project"] = p.Name, ["context"] = s.ClassName }))),
            ["gateway_port"] = gateway?.HostPort ?? 0,
            ["has_rate_limit"] = gateway?.RateLimit is not null,
            ["solution_projects"] = Array(SolutionProjects()),
            ["test_projects"] = Array(_solution.Include.Tests
                ? [DotnetPackagePlanner.ContractTestsProject, DotnetPackagePlanner.SmokeTestsProject]
                : System.Array.Empty<string>()),
            ["notes"] = Array(_notes.Select(n => n.Message)),
            ["verification"] = Array(_solution.Verification.Select(v => new ScriptObject { ["label"] = v.Label, ["verified_on"] = v.VerifiedOn })),
        };

        solution["projects"] = Array(_solution.Projects.Select(Project));
        solution["compose_projects"] = Array(_solution.Projects.Select(ComposeProject));
        solution["volumes"] = Array(_solution.Databases.Select(d => $"{d.Slug}-data").Concat(_solution.Brokers.Select(b => $"{b.Slug}-data")));
        (ScriptArray routes, ScriptArray inboxes) = Smoke();
        solution["smoke_routes"] = routes;
        solution["smoke_inboxes"] = inboxes;
        return solution;
    }

    /// <summary>Names of the src/ projects, in solution order.</summary>
    public IEnumerable<string> SolutionProjects()
    {
        foreach (ProjectIr project in _solution.Projects)
        {
            yield return project.Name;
        }

        yield return _solution.Name + DotnetPackagePlanner.ContractsSuffix;
        if (_solution.UsesMessaging)
        {
            yield return _solution.Name + DotnetPackagePlanner.MessagingSuffix;
        }

        yield return _solution.Name + DotnetPackagePlanner.DefaultsSuffix;
        if (_solution.Externals.Count > 0)
        {
            yield return DotnetPackagePlanner.StubsProject;
        }
    }

    private IEnumerable<ImageEntry> UsedImages()
    {
        var ids = new List<string> { "dotnet-sdk", "dotnet-aspnet" };
        if (_solution.UsesPostgres)
        {
            ids.Add("postgres");
        }

        if (_solution.UsesSqlServer)
        {
            ids.Add("sqlserver");
        }

        if (_solution.Brokers.Count > 0)
        {
            ids.Add("rabbitmq");
        }

        if (_solution.Caches.Count > 0)
        {
            ids.Add("valkey");
        }

        if (_solution.Include.OpenTelemetry)
        {
            ids.Add("aspire-dashboard");
        }

        if (_solution.Include.DevContainer)
        {
            ids.Add("devcontainer");
        }

        return ids.Select(id => _solution.Images.First(i => i.Id == id));
    }

    private static ScriptObject Tool(ToolEntry tool) => new()
    {
        ["id"] = tool.Id,
        ["version"] = tool.Version,
        ["command"] = tool.Command,
    };

    private static ScriptObject Contract(ContractIr contract) => new()
    {
        ["id"] = contract.Id,
        ["name"] = contract.Name,
        ["kind"] = contract.Kind,
        ["version"] = contract.Version,
        ["has_required_reference"] = contract.Fields.Any(f => f.Required && f.IsReferenceType),
        ["fields"] = Array(contract.Fields.Select(f => new ScriptObject
        {
            ["property"] = f.Property,
            ["json_name"] = f.JsonName,
            ["type"] = f.Type,
            ["element_type"] = f.ElementType,
            ["required"] = f.Required,
            ["list"] = f.List,
            ["is_reference_type"] = f.IsReferenceType,
            ["is_identity"] = f.IsIdentity,
            ["sample_expression"] = f.SampleExpression,
            ["fluent_rule"] = f.FluentRule,
        })),
    };

    private static ScriptObject Database(DatabaseIr database) => new()
    {
        ["slug"] = database.Slug,
        ["title"] = database.Title,
        ["is_postgres"] = database.IsPostgres,
        ["database_name"] = database.DatabaseName,
        ["host_port"] = database.HostPort,
    };

    private static ScriptObject Cache(CacheIr cache) => new()
    {
        ["slug"] = cache.Slug,
        ["title"] = cache.Title,
        ["connection_name"] = cache.ConnectionName,
        ["host_port"] = cache.HostPort,
    };

    internal static ScriptArray Array<T>(IEnumerable<T> items)
    {
        var array = new ScriptArray();
        foreach (T item in items)
        {
            array.Add(item);
        }

        return array;
    }

    internal static string Invariant(int value) => value.ToString(CultureInfo.InvariantCulture);

    /// <summary>Image references by catalog id.</summary>
    private sealed class DependencyCatalogImages(IReadOnlyList<ImageEntry> images)
    {
        public string Reference(string id) => images.First(i => i.Id == id).Reference;
    }
}
