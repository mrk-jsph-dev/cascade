using System.Text.Json.Nodes;
using Cascade.Model.Serialization;

namespace Cascade.Catalog.Tests;

/// <summary>Curated examples, optionally edited through their JSON.</summary>
internal static class Documents
{
    private static readonly string Root = Path.Combine(AppContext.BaseDirectory, "documents", "examples");

    public static CascadeDocument Load(string name, Action<JsonObject>? change = null)
    {
        JsonObject json = JsonNode.Parse(File.ReadAllText(Path.Combine(Root, $"{name}.cascade.json")))!.AsObject();
        change?.Invoke(json);
        return CascadeDocumentSerializer.Deserialize(json.ToJsonString());
    }

    public static JsonObject Implementation(this JsonObject document) => document["implementation"]!.AsObject();

    public static JsonObject Choice(string category, string option) => new() { ["category"] = category, ["option"] = option };

    public static JsonObject Technology(string nodeId, string capability, string choice) => new()
    {
        ["id"] = $"tech-{nodeId}-{capability}",
        ["capability"] = capability,
        ["scope"] = new JsonObject { ["level"] = "component", ["targetId"] = nodeId },
        ["choice"] = choice,
        ["decision"] = new JsonObject { ["status"] = "confirmed", ["source"] = "user" },
    };

    public static JsonObject Pin(string packageId, string version) => new() { ["packageId"] = packageId, ["version"] = version };

    public static JsonObject Override(string nodeId, JsonArray options, JsonArray? pins = null) =>
        new() { ["nodeId"] = nodeId, ["options"] = options, ["packageVersions"] = pins ?? [] };
}
