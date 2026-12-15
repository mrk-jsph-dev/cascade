using System.Text.Json.Nodes;
using Cascade.Model.Serialization;

namespace Cascade.Validation.Tests;

/// <summary>
/// The curated examples from packages/model, plus helpers that derive a document with one
/// deliberate defect by editing an example's JSON.
/// </summary>
internal static class Examples
{
    private static readonly string Root = Path.Combine(AppContext.BaseDirectory, "documents", "examples");

    public const string Ecommerce = "ecommerce";

    public static TheoryData<string> Names()
    {
        var data = new TheoryData<string>();
        foreach (string path in Directory.EnumerateFiles(Root, "*.cascade.json").Order(StringComparer.Ordinal))
        {
            data.Add(Path.GetFileName(path).Replace(".cascade.json", string.Empty, StringComparison.Ordinal));
        }

        return data;
    }

    public static string Text(string name) => File.ReadAllText(Path.Combine(Root, $"{name}.cascade.json"));

    public static CascadeDocument Load(string name) => CascadeDocumentSerializer.Deserialize(Text(name));

    /// <summary>Loads an example, applies <paramref name="change"/> to its JSON, and parses the result.</summary>
    public static CascadeDocument Mutate(string name, Action<JsonObject> change)
    {
        JsonObject json = JsonNode.Parse(Text(name))!.AsObject();
        change(json);
        return CascadeDocumentSerializer.Deserialize(json.ToJsonString());
    }

    public static CascadeDocument Ecommerce_(Action<JsonObject> change) => Mutate(Ecommerce, change);

    public static JsonObject NodeById(this JsonObject doc, string id) =>
        doc["nodes"]!.AsArray().Select(n => n!.AsObject()).Single(n => (string)n["id"]! == id);

    public static JsonObject EdgeById(this JsonObject doc, string id) =>
        doc["edges"]!.AsArray().Select(n => n!.AsObject()).Single(n => (string)n["id"]! == id);

    public static JsonObject Operation(this JsonObject doc, string nodeId, string operationId) =>
        doc.NodeById(nodeId)["spec"]!["operations"]!.AsArray().Select(n => n!.AsObject()).Single(n => (string)n["id"]! == operationId);

    public static JsonArray Nodes(this JsonObject doc) => doc["nodes"]!.AsArray();

    public static JsonArray Edges(this JsonObject doc) => doc["edges"]!.AsArray();

    public static JsonObject Clone(this JsonObject value) => value.DeepClone().AsObject();
}
