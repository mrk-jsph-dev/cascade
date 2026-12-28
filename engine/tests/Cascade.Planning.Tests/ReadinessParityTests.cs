using System.Text.Json;
using System.Text.Json.Nodes;
using Cascade.Model.Serialization;
using Cascade.Planning.Labels;

namespace Cascade.Planning.Tests;

/// <summary>
/// Checks the C# readiness port against the fixtures the web app's readiness.ts is also checked
/// against. The contract is level, counts and the ordered open items (key, state, target); labels
/// are UI text and are not part of it.
/// </summary>
public sealed class ReadinessParityTests
{
    private static readonly string Root = Path.Combine(AppContext.BaseDirectory, "fixtures", "readiness");

    private static JsonObject Expected() => JsonNode.Parse(File.ReadAllText(Path.Combine(Root, "expected.json")))!.AsObject();

    public static TheoryData<string> Cases()
    {
        var data = new TheoryData<string>();
        foreach (string name in Expected().Select(p => p.Key).Order(StringComparer.Ordinal))
        {
            data.Add(name);
        }

        return data;
    }

    [Fact]
    public void Every_fixture_document_has_an_expectation_and_none_are_missing()
    {
        string[] documents = [.. Directory.EnumerateFiles(Root, "*.cascade.json")
            .Select(p => Path.GetFileName(p).Replace(".cascade.json", string.Empty, StringComparison.Ordinal))
            .Order(StringComparer.Ordinal)];
        string[] expected = [.. Expected().Select(p => p.Key).Order(StringComparer.Ordinal)];

        Assert.True(documents.Length >= 8, $"Expected at least 8 readiness fixtures, found {documents.Length}.");
        Assert.Equal(expected, documents);
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public void Engine_validation_reports_the_expected_model_errors(string name)
    {
        CascadeDocument document = Load(name);
        string[] codes = [.. ArchitectureValidator.Validate(document).Issues
            .Where(i => i.Severity == IssueSeverity.Error && i.Scope == RuleScope.Model)
            .Select(i => i.Code)];

        string[] expected = [.. Expected()[name]!["modelErrors"]!.AsArray().Select(c => (string)c!)];
        Assert.Equal(expected, codes);
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public void Assessment_matches_the_shared_expectation(string name)
    {
        CascadeDocument document = Load(name);
        ReadinessAssessment assessment = PlanReadiness.Assess(document, ArchitectureValidator.Validate(document));

        JsonObject expected = Expected()[name]!.AsObject().DeepClone().AsObject();
        expected.Remove("modelErrors");
        expected.Remove("designs");
        JsonNode actual = JsonNode.Parse(JsonSerializer.Serialize(assessment, PlanningJsonContext.Default.ReadinessAssessment))!;
        Assert.True(JsonNode.DeepEquals(expected, actual), $"{name}: expected {expected.ToJsonString()}, got {actual.ToJsonString()}");
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public void Each_design_is_assessed_on_its_own(string name)
    {
        CascadeDocument document = Load(name);
        ValidationReport report = ArchitectureValidator.Validate(document);
        var actual = new JsonObject();
        foreach (DesignArea area in DesignAreas.Of(document))
        {
            actual[PlanLabels.Area(area).ToLowerInvariant()] = JsonNode.Parse(JsonSerializer.Serialize(PlanReadiness.Assess(document, report, area), PlanningJsonContext.Default.ReadinessAssessment));
        }

        JsonNode expected = Expected()[name]!["designs"]!;
        Assert.True(JsonNode.DeepEquals(expected, actual), $"{name}: expected {expected.ToJsonString()}, got {actual.ToJsonString()}");
    }

    private static CascadeDocument Load(string name) =>
        CascadeDocumentSerializer.Deserialize(File.ReadAllText(Path.Combine(Root, $"{name}.cascade.json")));
}
