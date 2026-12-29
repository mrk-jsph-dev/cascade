using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Cascade.Model.Serialization;
using Cascade.Planning.Package;

namespace Cascade.Planning.Tests;

/// <summary>
/// A plan is read by people who never saw the tool it came from: its documents and diagrams use the
/// designer's names and the plan's own references, never the model's ids or the tool's name.
/// The data file is the exception, because importing it again needs the ids and the format name.
/// </summary>
public sealed class PlanLanguageTests
{
    // Ids of a page and a scenario that are also ordinary words a plan may use.
    private static readonly string[] PlainWords = ["overview", "baseline"];

    public static TheoryData<string> Documents()
    {
        var data = new TheoryData<string>();
        foreach (string folder in new[] { "templates", "examples", Path.Combine("fixtures", "readiness"), Path.Combine("fixtures", "delivery"), Path.Combine("fixtures", "designs"), Path.Combine("fixtures", "generated") })
        {
            foreach (string file in Directory.GetFiles(Path.Combine(AppContext.BaseDirectory, folder), "*.cascade.json").Order(StringComparer.Ordinal))
            {
                data.Add(Path.GetRelativePath(AppContext.BaseDirectory, file));
            }
        }

        return data;
    }

    [Theory]
    [MemberData(nameof(Documents))]
    public void No_document_shows_a_model_id_or_names_the_tool(string path)
    {
        string text = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, path));
        string[] ids = [.. Ids(JsonNode.Parse(text)).Distinct(StringComparer.Ordinal).Where(id => !PlainWords.Contains(id))];
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(text);
        DesignArea?[] designs = [null, .. DesignAreas.Of(document).Select(a => (DesignArea?)a)];
        IEnumerable<PlanFile> files = designs.SelectMany(d => PlanPackageBuilder.Build(
            document,
            new PlanOptions { Design = d, IncludeInfrastructure = true, IncludePipeline = true, IncludeTerraform = true }).Files);

        foreach (PlanFile file in files.Where(f => f.Path is not ("architecture.json" or "design.json")))
        {
            Assert.DoesNotContain("cascade", file.Content, StringComparison.OrdinalIgnoreCase);
            Assert.All(ids, id => Assert.DoesNotMatch($@"(?<![\w-]){Regex.Escape(id)}(?![\w-])", file.Content));
        }
    }

    [Theory]
    [InlineData("complex", "delivery")]
    [InlineData("delivery", "complex")]
    [InlineData("ai-assistant", "node-services")]
    [InlineData("aws-services", "gcp-services")]
    public void No_change_plan_shows_a_model_id_or_names_the_tool(string earlier, string current)
    {
        string[] ids = [.. Ids(JsonNode.Parse(Fixtures.Text(earlier))).Concat(Ids(JsonNode.Parse(Fixtures.Text(current)))).Distinct(StringComparer.Ordinal).Where(id => !PlainWords.Contains(id))];
        PlanPackage package = PlanPackageBuilder.BuildChange(Fixtures.Load(earlier), Fixtures.Load(current), PlanOptions.Default);
        foreach (PlanFile file in package.Files.Where(f => f.Path != "architecture.json"))
        {
            Assert.DoesNotContain("cascade", file.Content, StringComparison.OrdinalIgnoreCase);
            Assert.All(ids, id => Assert.DoesNotMatch($@"(?<![\w-]){Regex.Escape(id)}(?![\w-])", file.Content));
        }
    }

    [Fact]
    public void The_ids_this_checks_for_are_in_the_canonical_copy()
    {
        PlanPackage package = PlanPackageBuilder.Build(Fixtures.Load("complex"));
        Assert.Contains("\"q-avail\"", package.Files.Single(f => f.Path == "architecture.json").Content, StringComparison.Ordinal);
        Assert.Contains("q-avail", Ids(JsonNode.Parse(Fixtures.Text("complex"))));
    }

    private static IEnumerable<string> Ids(JsonNode? node) => node switch
    {
        JsonObject o => o.SelectMany(p => p.Key == "id" && p.Value is JsonValue value && value.TryGetValue(out string? id) ? [id] : Ids(p.Value)),
        JsonArray a => a.SelectMany(Ids),
        _ => [],
    };
}
