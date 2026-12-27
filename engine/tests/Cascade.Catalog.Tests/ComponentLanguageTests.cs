using System.Text.Json.Nodes;
using Cascade.Catalog.Resolution;

namespace Cascade.Catalog.Tests;

/// <summary>The shared cases the web app's language rule is also checked against.</summary>
public sealed class ComponentLanguageTests
{
    private static readonly JsonArray Cases = JsonNode.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "documents", "technology", "component-languages.json")))!["cases"]!.AsArray();

    public static TheoryData<string> Names => [.. Cases.Select(c => (string)c!["name"]!)];

    [Theory]
    [MemberData(nameof(Names))]
    public void Finds_the_language_and_what_does_not_fit(string name)
    {
        JsonObject expected = Cases.Single(c => (string)c!["name"]! == name)!.AsObject();
        string nodeId = (string)expected["node"]!;
        CascadeDocument document = Documents.Load("ecommerce", json =>
        {
            foreach (JsonNode? node in json["nodes"]!.AsArray().Where(n => (string)n!["kind"]! == "database"))
            {
                node!["spec"]!["family"] = (string)expected["databaseFamily"]!;
            }

            json["design"]!["technologies"] = new JsonArray([.. expected["choices"]!.AsArray().Select(c => Documents.Technology(nodeId, (string)c!["capability"]!, (string)c["choice"]!))]);
            if ((string?)expected["hosting"] is { } hosting)
            {
                json["design"]!["delivery"]!["target"] = "azure";
                json["design"]!["delivery"]!["targetDecision"] = new JsonObject { ["status"] = "confirmed", ["source"] = "user" };
                json["design"]!["delivery"]!["services"] = new JsonArray(new JsonObject
                {
                    ["id"] = nodeId,
                    ["nodeIds"] = new JsonArray(nodeId),
                    ["environments"] = new JsonArray(),
                    ["mappingId"] = hosting,
                    ["decision"] = new JsonObject { ["status"] = "confirmed", ["source"] = "user" },
                });
            }
        });

        Assert.Equal((string?)expected["language"], ComponentLanguage.Of(document, document.Nodes.Single(n => n.Id == nodeId), CatalogSet.Embedded));
        Assert.Equal(expected["misfits"]!.AsArray().Select(m => (string)m!), TechnologyFit.Misfits(document, CatalogSet.Embedded).Select(m => m.Message));
    }
}
