using System.Text.Json.Nodes;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>What the plan says about components written in Java, alone and beside other languages.</summary>
public sealed class JavaStackTests
{
    private static readonly PlanOptions Both = new() { IncludeInfrastructure = true, IncludePipeline = true };

    private static string Content(PlanPackage package, string path) => package.Files.Single(f => f.Path == path).Content;

    private static JsonObject Selection(JsonObject json, string choice) =>
        json["design"]!["technologies"]!.AsArray().First(t => (string?)t!["choice"] == choice)!.AsObject();

    [Fact]
    public void Every_choice_has_its_label_source_and_date_and_nothing_is_for_another_language()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load("java-services"), Both);
        string stack = Content(package, "technology-stack.md");

        foreach (string label in (string[])["Java 25 (LTS)", "Spring Boot 4", "Spring Data JPA", "Hibernate Validator 9", "Logback 1", "Azure Service Bus client 7", "Spring Cloud Gateway 5"])
        {
            Assert.Contains(label, stack, StringComparison.Ordinal);
        }

        Assert.Contains("Source: https://aws.amazon.com/corretto/faqs/ (checked 2026-12-25)", stack, StringComparison.Ordinal);
        Assert.Equal(stack.Split('\n').Count(l => l.StartsWith("| T", StringComparison.Ordinal)), stack.Split('\n').Count(l => l.Contains("Source: https://", StringComparison.Ordinal)));
        Assert.DoesNotContain("do not fit together", stack, StringComparison.Ordinal);
        Assert.All(package.Files.Where(f => f.Path != "architecture.json"), f =>
        {
            foreach (string term in (string[])[".NET", "YARP", "dotnet", "C#", "NuGet", "EF Core", "Node.js", "TypeScript", "npm", "Fastify", "Python", "FastAPI"])
            {
                Assert.DoesNotContain(term, f.Content, StringComparison.OrdinalIgnoreCase);
            }
        });
        Assert.All(package.Readiness.Artifacts, a => Assert.Equal(ArtifactStatus.NeedsExternalValidation, a.Status));
    }

    [Theory]
    [InlineData("efcore", @"- \*\*T\d+\*\* EF Core is for \.NET, but .+ uses Java\.")]
    [InlineData("typeorm", @"- \*\*T\d+\*\* TypeORM 1 is for Node\.js, but .+ uses Java\.")]
    [InlineData("sqlalchemy", @"- \*\*T\d+\*\* SQLAlchemy 2 is for Python, but .+ uses Java\.")]
    public void A_choice_for_another_language_is_reported_with_its_reference(string choice, string expected)
    {
        CascadeDocument document = Fixtures.Mutate("java-services", json => Selection(json, "spring-data-jpa")["choice"] = choice);

        string stack = Content(PlanPackageBuilder.Build(document), "technology-stack.md");

        Assert.Contains("## Choices that do not fit together", stack, StringComparison.Ordinal);
        Assert.Matches(expected, stack);
    }
}
