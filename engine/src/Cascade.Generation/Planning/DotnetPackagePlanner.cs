using Cascade.Catalog.Resolution;
using Cascade.Generation.Naming;

namespace Cascade.Generation.Planning;

/// <summary>
/// Decides which projects the .NET adapter generates and which packages each one references,
/// from the document's edges and the components' effective options. Compatibility checks run on
/// this plan, before any file is rendered.
/// </summary>
public static class DotnetPackagePlanner
{
    /// <summary>Suffix of the shared contracts project, after the solution name.</summary>
    public const string ContractsSuffix = ".Contracts";

    /// <summary>Suffix of the shared health, telemetry and hosting defaults project.</summary>
    public const string DefaultsSuffix = ".ServiceDefaults";

    /// <summary>Suffix of the shared RabbitMQ publisher, consumer and outbox dispatcher project.</summary>
    public const string MessagingSuffix = ".Messaging";

    /// <summary>Local stand-ins for external APIs.</summary>
    public const string StubsProject = "Dev.ExternalStubs";

    /// <summary>Contract serialization tests.</summary>
    public const string ContractTestsProject = "Contracts.Tests";

    /// <summary>End-to-end tests against the running Compose stack.</summary>
    public const string SmokeTestsProject = "Smoke.Tests";

    private static readonly string[] TelemetryPackages =
    [
        "OpenTelemetry.Exporter.OpenTelemetryProtocol",
        "OpenTelemetry.Extensions.Hosting",
        "OpenTelemetry.Instrumentation.AspNetCore",
        "OpenTelemetry.Instrumentation.Http",
        "OpenTelemetry.Instrumentation.Runtime",
    ];

    private static readonly string[] TestPackages = ["Microsoft.NET.Test.Sdk", "xunit.runner.visualstudio", "xunit.v3"];

    /// <summary>Plans the solution's projects in a stable order: components in document order, then shared and test projects.</summary>
    public static IReadOnlyList<PlannedProject> Plan(CascadeDocument document, IReadOnlyList<NodeProfile> profiles)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(profiles);
        string solution = SolutionName(document);
        var projects = new List<PlannedProject>();
        bool messaging = false;
        foreach (NodeProfile profile in profiles)
        {
            Node node = document.Nodes.First(n => n.Id == profile.NodeId);
            var packages = new SortedSet<string>(StringComparer.Ordinal);
            if (node is GatewayNode)
            {
                packages.Add("Yarp.ReverseProxy");
            }
            else
            {
                AddComponentPackages(document, node, profile, packages);
                messaging |= profile.OptionFor("messaging") is not null;
            }

            if (profile.OptionFor("logging") == "serilog")
            {
                packages.Add("Serilog.AspNetCore");
            }

            projects.Add(new PlannedProject { Name = Names.FromSlug(node.Slug), NodeId = node.Id, Packages = [.. packages] });
        }

        projects.Add(new PlannedProject { Name = solution + ContractsSuffix, Packages = [] });
        projects.Add(new PlannedProject
        {
            Name = solution + DefaultsSuffix,
            Packages = document.Implementation.Global.Include.OpenTelemetry ? TelemetryPackages : [],
        });
        if (messaging)
        {
            projects.Add(new PlannedProject { Name = solution + MessagingSuffix, Packages = ["RabbitMQ.Client"] });
        }

        if (document.Nodes.OfType<ExternalNode>().Any())
        {
            projects.Add(new PlannedProject { Name = StubsProject, Packages = [] });
        }

        if (document.Implementation.Global.Include.Tests)
        {
            projects.Add(new PlannedProject { Name = ContractTestsProject, Packages = TestPackages });
            projects.Add(new PlannedProject { Name = SmokeTestsProject, Packages = TestPackages });
        }

        return projects;
    }

    /// <summary>
    /// The solution name: the document name as PascalCase. Shared projects are prefixed with it,
    /// as namespaces like Shared.* would use a Visual Basic keyword (CA1716).
    /// </summary>
    public static string SolutionName(CascadeDocument document) => Names.FromSlug(SolutionSlug(document));

    /// <summary>The solution's kebab-case slug: archive root folder and Compose project name.</summary>
    public static string SolutionSlug(CascadeDocument document)
    {
        ArgumentNullException.ThrowIfNull(document);
        return Names.SlugFromText(document.Name, "cascade-solution");
    }

    private static void AddComponentPackages(CascadeDocument document, Node node, NodeProfile profile, SortedSet<string> packages)
    {
        if (node is ServiceNode)
        {
            packages.Add("Microsoft.AspNetCore.OpenApi");
            if (profile.OptionFor("validation") == "fluentvalidation")
            {
                packages.Add("FluentValidation.DependencyInjectionExtensions");
            }
        }

        IEnumerable<DatabaseFamily> families = document.Edges.OfType<PersistenceEdge>()
            .Where(e => e.Source.NodeId == node.Id)
            .Select(e => document.Nodes.OfType<DatabaseNode>().FirstOrDefault(d => d.Id == e.Target.NodeId))
            .OfType<DatabaseNode>()
            .Select(d => d.Spec.Family)
            .Distinct();
        foreach (DatabaseFamily family in families)
        {
            if (profile.OptionFor("persistence") == "dapper")
            {
                packages.Add("Dapper");
                if (family == DatabaseFamily.PostgreSql)
                {
                    packages.Add("Npgsql");
                }
                else
                {
                    packages.Add("Microsoft.Data.SqlClient");

                    // Raises the transitive Microsoft.Bcl.Cryptography of Microsoft.Data.SqlClient
                    // 8.0.0 (10.0.15, GHSA-jhxf-6qff-p2jg) to the patched release.
                    packages.Add("Microsoft.Bcl.Cryptography");
                }
            }
            else
            {
                packages.Add("Microsoft.EntityFrameworkCore.Design");
                packages.Add("Microsoft.Extensions.Diagnostics.HealthChecks.EntityFrameworkCore");
                packages.Add(family == DatabaseFamily.PostgreSql ? "Npgsql.EntityFrameworkCore.PostgreSQL" : "Microsoft.EntityFrameworkCore.SqlServer");
            }
        }

        if (document.Edges.OfType<HttpEdge>().Any(e => e.Source.NodeId == node.Id))
        {
            packages.Add("Microsoft.Extensions.Http.Resilience");
        }

        if (document.Edges.OfType<CacheEdge>().Any(e => e.Source.NodeId == node.Id))
        {
            packages.Add("Microsoft.Extensions.Caching.StackExchangeRedis");
        }
    }
}
