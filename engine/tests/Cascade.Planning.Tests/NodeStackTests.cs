using System.Text.Json.Nodes;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>What the plan says about components written for Node.js, alone and beside .NET ones.</summary>
public sealed class NodeStackTests
{
    private static readonly PlanOptions Both = new() { IncludeInfrastructure = true, IncludePipeline = true };

    private static string Content(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    private static JsonObject Selection(JsonObject json, string choice) =>
        json["design"]!["technologies"]!.AsArray().First(t => (string?)t!["choice"] == choice)!.AsObject();

    private static void AddDotnetBuild(JsonObject json) =>
        json["design"]!["delivery"]!["pipeline"]!["stages"]![0]!["steps"]!.AsArray().Add(new JsonObject { ["id"] = "step-dotnet", ["action"] = "dotnet-build" });

    [Fact]
    public void Every_choice_has_its_label_source_and_date_and_nothing_is_for_dotnet()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load("node-services"), Both);
        string stack = Content(package, "technology-stack.md");

        Assert.Contains("TypeScript · Node.js 26 (LTS)", stack, StringComparison.Ordinal);
        Assert.Contains("Source: https://nodejs.org/en/about/previous-releases (checked 2026-12-25)", stack, StringComparison.Ordinal);
        Assert.Equal(stack.Split('\n').Count(l => l.StartsWith("| T", StringComparison.Ordinal)), stack.Split('\n').Count(l => l.Contains("Source: https://", StringComparison.Ordinal)));
        Assert.DoesNotContain("do not fit together", stack, StringComparison.Ordinal);
        Assert.All(package.Files.Where(f => f.Path != "architecture.json"), f =>
        {
            foreach (string term in (string[])[".NET", "YARP", "dotnet", "C#", "NuGet", "csproj", "EF Core", "appsettings"])
            {
                Assert.DoesNotContain(term, f.Content, StringComparison.OrdinalIgnoreCase);
            }
        });
    }

    [Fact]
    public void A_choice_for_another_language_is_reported_with_its_reference()
    {
        CascadeDocument document = Fixtures.Mutate("node-services", json => Selection(json, "typeorm")["choice"] = "efcore");

        string stack = Content(PlanPackageBuilder.Build(document), "technology-stack.md");

        Assert.Contains("## Choices that do not fit together", stack, StringComparison.Ordinal);
        Assert.Matches(@"- \*\*T\d+\*\* EF Core is for \.NET, but .+ uses Node\.js\.", stack);
    }

    [Fact]
    public void A_misfit_tells_components_with_the_same_name_apart()
    {
        CascadeDocument document = Fixtures.Mutate("node-services", json =>
        {
            Selection(json, "typeorm")["choice"] = "efcore";
            foreach (JsonNode? node in json["nodes"]!.AsArray())
            {
                node!["name"] = "Orders";
            }
        });

        string stack = Content(PlanPackageBuilder.Build(document), "technology-stack.md");

        Assert.Matches(@"EF Core is for \.NET, but Orders \(C\d+\) uses Node\.js\.", stack);
    }

    [Fact]
    public void Dotnet_steps_make_the_workflow_unavailable_when_nothing_uses_dotnet()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Mutate("node-services", AddDotnetBuild), Both);

        ReferenceArtifact workflow = package.Readiness.Artifacts[1];
        Assert.Equal(ArtifactStatus.NeedsConfiguration, workflow.Status);
        Assert.Equal("Replace the .NET steps in Build; no component uses .NET.", workflow.Reason);
        Assert.Contains("## Components the .NET steps do not cover", Content(package, "pipeline.md"), StringComparison.Ordinal);
    }

    [Fact]
    public void Beside_a_dotnet_component_the_workflow_stays_available_and_the_plan_names_the_rest()
    {
        CascadeDocument document = Fixtures.Mutate("node-services", json =>
        {
            AddDotnetBuild(json);
            JsonArray technologies = json["design"]!["technologies"]!.AsArray();
            foreach (JsonNode? item in technologies.Where(t => (string)t!["scope"]!["targetId"]! == "n-api").ToList())
            {
                technologies.Remove(item);
            }

            technologies.Add(new JsonObject
            {
                ["id"] = "t-api-dotnet",
                ["capability"] = "language-framework",
                ["scope"] = new JsonObject { ["level"] = "component", ["targetId"] = "n-api" },
                ["choice"] = "net10.0",
                ["decision"] = new JsonObject { ["status"] = "confirmed", ["source"] = "user" },
            });
        });

        PlanPackage package = PlanPackageBuilder.Build(document, Both);

        Assert.Equal(ArtifactStatus.NeedsExternalValidation, package.Readiness.Artifacts[1].Status);
        string uncovered = Content(package, "pipeline.md").Split("## Components the .NET steps do not cover")[1];
        Assert.Contains("Delivery", uncovered, StringComparison.Ordinal);
        Assert.DoesNotContain("Notification API", uncovered, StringComparison.Ordinal);
    }

    [Fact]
    public void A_design_without_languages_keeps_its_dotnet_workflow()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load("delivery"), Both);

        Assert.Equal(ArtifactStatus.NeedsExternalValidation, package.Readiness.Artifacts[1].Status);
        Assert.DoesNotContain("do not cover", Content(package, "pipeline.md"), StringComparison.Ordinal);
    }
}
