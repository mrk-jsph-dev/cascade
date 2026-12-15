using System.Text.Json.Nodes;
using Cascade.Catalog;
using Cascade.Catalog.Data;
using Cascade.Catalog.Resolution;
using Cascade.Generation.Compatibility;
using Cascade.Generation.Planning;
using Cascade.Validation;

namespace Cascade.Generation.Tests;

public sealed class CompatibilityTests
{
    private static CompatibilityReport Analyze(CascadeDocument document, CatalogSet? catalog = null)
    {
        catalog ??= CatalogSet.Embedded;
        IReadOnlyList<NodeProfile> profiles = ProfileResolver.Resolve(document, catalog.Dependencies);
        return CompatibilityAnalyzer.Analyze(document, catalog, profiles, DotnetPackagePlanner.Plan(document, profiles));
    }

    private static CompatibilityReport Analyze(Action<JsonObject> change) => Analyze(Examples.Load("ecommerce", change));

    [Theory]
    [MemberData(nameof(Examples.All), MemberType = typeof(Examples))]
    public void The_examples_have_no_compatibility_errors(string name)
    {
        CompatibilityReport report = Analyze(Examples.Load(name));

        Assert.False(report.Blocked, string.Join("; ", report.Issues.Select(i => i.Message)));
    }

    [Fact]
    public void An_untested_combination_is_blocked_with_the_nearest_tested_profile_as_fix()
    {
        CompatibilityReport report = Analyze(json => json.Global()["options"] = new JsonArray(Examples.Choice("logging", "serilog")));

        CompatibilityIssue issue = Assert.Single(report.Issues, i => i.Code == "CAS-E306" && i.NodeId == "n-orders");
        Assert.Equal(FixCommands.ApplyProfile, issue.Fix!.Command);
        Assert.Equal("global", issue.Fix.Arguments["scope"]);
        Assert.True(report.Blocked);
    }

    [Fact]
    public void A_component_override_is_fixed_on_that_component()
    {
        CompatibilityReport report = Analyze(json =>
            json.Implementation()["overrides"] = new JsonArray(Examples.Override("n-orders", [Examples.Choice("validation", "fluentvalidation")])));

        CompatibilityIssue issue = Assert.Single(report.Issues, i => i.Code == "CAS-E306");
        Assert.Equal("n-orders", issue.Fix!.Arguments["scope"]);
        // Recommended and Controllers and EF Core both differ in one category; catalog order breaks the tie.
        Assert.Equal("recommended", issue.Fix.Arguments["profileId"]);
    }

    [Fact]
    public void Unknown_and_unavailable_options_are_errors_with_the_default_as_fix()
    {
        CompatibilityReport report = Analyze(json => json.Global()["options"] = new JsonArray(Examples.Choice("persistence", "nhibernate"), Examples.Choice("colour", "blue")));

        CompatibilityIssue unknownOption = Assert.Single(report.Issues, i => i.Code == "CAS-E303" && i.Category == "persistence");
        Assert.Equal("efcore", unknownOption.Fix!.Arguments["option"]);
        Assert.Contains(report.Issues, i => i.Code == "CAS-E303" && i.Category == "colour");
    }

    [Fact]
    public void An_override_of_an_irrelevant_category_is_a_warning()
    {
        CompatibilityReport report = Analyze(json =>
            json.Implementation()["overrides"] = new JsonArray(Examples.Override("n-inventory", [Examples.Choice("cache", "redis")])));

        CompatibilityIssue issue = Assert.Single(report.Issues, i => i.Code == "CAS-W302");
        Assert.Equal(FixCommands.ClearOverrideOption, issue.Fix!.Command);
        Assert.False(report.Blocked);
    }

    [Theory]
    [InlineData("Npgsql.EntityFrameworkCore.PostgreSQL", "10.0.3", "CAS-W303")]
    [InlineData("Npgsql.EntityFrameworkCore.PostgreSQL", "9.0.4", "CAS-E308")]
    [InlineData("Yarp.ReverseProxy", "2.0.0", "CAS-E307")]
    [InlineData("Yarp.ReverseProxy", "two", "CAS-E314")]
    [InlineData("Dapper", "2.1.100", "CAS-W307")]
    public void Pinned_versions_are_checked_against_the_catalog(string packageId, string version, string code)
    {
        CompatibilityReport report = Analyze(json => json.Global()["packageVersions"] = new JsonArray(Examples.Pin(packageId, version)));

        CompatibilityIssue issue = Assert.Single(report.Issues, i => i.Code == code);
        Assert.Equal(packageId, issue.PackageId);
    }

    [Fact]
    public void A_blocked_version_names_its_advisories()
    {
        CompatibilityReport report = Analyze(json => json.Global()["packageVersions"] = new JsonArray(Examples.Pin("Yarp.ReverseProxy", "2.0.0")));

        Assert.Contains("GHSA-jrjw-qgr2-wfcg", Assert.Single(report.Issues, i => i.Code == "CAS-E307").Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Different_versions_of_one_package_break_central_package_management()
    {
        CompatibilityReport report = Analyze(json => json.Implementation()["overrides"] = new JsonArray(
            Examples.Override("n-orders", [], [Examples.Pin("Npgsql.EntityFrameworkCore.PostgreSQL", "10.0.3")])));

        CompatibilityIssue issue = Assert.Single(report.Issues, i => i.Code == "CAS-E311");
        Assert.Equal("n-orders", issue.NodeId);
        Assert.Equal(FixCommands.RemovePackagePin, issue.Fix!.Command);
    }

    [Fact]
    public void Conflicting_dependency_ranges_are_reported_per_project()
    {
        CatalogSet embedded = CatalogSet.Embedded;
        DependencyCatalog strict = embedded.Dependencies with
        {
            Packages = [.. embedded.Dependencies.Packages.Select(p => p.Id != "Microsoft.EntityFrameworkCore.Design" ? p : p with
            {
                Versions = [p.Versions[0] with { Requires = [new PackageRequirement { PackageId = "Microsoft.EntityFrameworkCore.Relational", Range = "[11.0.0, )" }] }],
            })],
        };

        CompatibilityReport report = Analyze(Examples.Load("ecommerce"), new CatalogSet(strict, embedded.Providers, embedded.Practices));

        Assert.Contains(report.Issues, i => i.Code == "CAS-E310" && i.NodeId == "n-orders" && i.PackageId == "Microsoft.EntityFrameworkCore.Relational");
    }

    [Fact]
    public void A_roadmap_deployment_target_is_blocked_with_local_as_fix()
    {
        CompatibilityReport report = Analyze(json => json.Implementation()["deployment"]!["target"] = "gcp");

        CompatibilityIssue issue = Assert.Single(report.Issues, i => i.Code == "CAS-E302");
        Assert.Equal("local", issue.Fix!.Arguments["target"]);
    }

    [Fact]
    public void The_sql_server_developer_edition_license_is_a_warning()
    {
        CompatibilityReport report = Analyze(Examples.Load("wallet"));

        Assert.Contains(report.Issues, i => i.Code == "CAS-W305" && i.Message.Contains("Developer edition", StringComparison.Ordinal));
        Assert.False(report.Blocked);
    }

    [Fact]
    public void The_package_graph_lists_each_project_reference_with_its_provenance()
    {
        CompatibilityReport report = Analyze(json => json.Global()["packageVersions"] = new JsonArray(Examples.Pin("Yarp.ReverseProxy", "2.3.0")));

        PackageUse yarp = Assert.Single(report.Packages, p => p.PackageId == "Yarp.ReverseProxy");
        Assert.Equal(Provenance.Inherited, yarp.Provenance);
        Assert.Equal("ApiGateway", yarp.Project);
        Assert.Contains(report.Packages, p => p.Project == "ECommercePlatform.Messaging" && p.PackageId == "RabbitMQ.Client" && p.Provenance == Provenance.Default);
    }
}
