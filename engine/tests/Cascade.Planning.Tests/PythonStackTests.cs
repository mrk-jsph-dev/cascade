using System.Text.Json.Nodes;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>What the plan says about components written in Python, alone and beside other languages.</summary>
public sealed class PythonStackTests
{
    private static readonly PlanOptions Both = new() { IncludeInfrastructure = true, IncludePipeline = true };

    private static string Content(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    private static JsonObject Selection(JsonObject json, string choice) =>
        json["design"]!["technologies"]!.AsArray().First(t => (string?)t!["choice"] == choice)!.AsObject();

    [Fact]
    public void Every_choice_has_its_label_source_and_date_and_nothing_is_for_another_language()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load("python-services"), Both);
        string stack = Content(package, "technology-stack.md");

        foreach (string label in (string[])["Python 3.15", "FastAPI", "SQLAlchemy 2", "Pydantic 2", "structlog", "Azure Service Bus client 7", "aiohttp 3"])
        {
            Assert.Contains(label, stack, StringComparison.Ordinal);
        }

        Assert.Contains("Source: https://devguide.python.org/versions/ (checked 2026-12-25)", stack, StringComparison.Ordinal);
        Assert.Equal(stack.Split('\n').Count(l => l.StartsWith("| T", StringComparison.Ordinal)), stack.Split('\n').Count(l => l.Contains("Source: https://", StringComparison.Ordinal)));
        Assert.DoesNotContain("do not fit together", stack, StringComparison.Ordinal);
        Assert.All(package.Files.Where(f => f.Path != "architecture.json"), f =>
        {
            foreach (string term in (string[])[".NET", "YARP", "dotnet", "C#", "NuGet", "EF Core", "Node.js", "TypeScript", "npm", "Fastify"])
            {
                Assert.DoesNotContain(term, f.Content, StringComparison.OrdinalIgnoreCase);
            }
        });
        Assert.All(package.Readiness.Artifacts, a => Assert.Equal(ArtifactStatus.NeedsExternalValidation, a.Status));
    }

    [Theory]
    [InlineData("efcore", @"- \*\*T\d+\*\* EF Core is for \.NET, but .+ uses Python\.")]
    [InlineData("typeorm", @"- \*\*T\d+\*\* TypeORM 1 is for Node\.js, but .+ uses Python\.")]
    public void A_choice_for_another_language_is_reported_with_its_reference(string choice, string expected)
    {
        CascadeDocument document = Fixtures.Mutate("python-services", json => Selection(json, "sqlalchemy")["choice"] = choice);

        string stack = Content(PlanPackageBuilder.Build(document), "technology-stack.md");

        Assert.Contains("## Choices that do not fit together", stack, StringComparison.Ordinal);
        Assert.Matches(expected, stack);
    }

    [Fact]
    public void Dotnet_steps_cover_only_the_dotnet_component_of_a_mixed_design()
    {
        CascadeDocument document = Fixtures.Mutate("python-services", json =>
        {
            json["design"]!["delivery"]!["pipeline"]!["stages"]![0]!["steps"]!.AsArray().Add(new JsonObject { ["id"] = "step-dotnet", ["action"] = "dotnet-build" });
            JsonArray technologies = json["design"]!["technologies"]!.AsArray();
            foreach (JsonNode? item in technologies.Where(t => (string)t!["scope"]!["targetId"]! == "n-api" && (string)t["capability"]! != "language-framework").ToList())
            {
                technologies.Remove(item);
            }

            technologies.Single(t => (string)t!["scope"]!["targetId"]! == "n-api")!["choice"] = "net10.0";
        });

        string uncovered = Content(PlanPackageBuilder.Build(document, Both), "pipeline.md").Split("## Components the .NET steps do not cover")[1];

        Assert.Contains("Delivery Worker", uncovered, StringComparison.Ordinal);
        Assert.DoesNotContain("Notification API", uncovered, StringComparison.Ordinal);
    }
}
