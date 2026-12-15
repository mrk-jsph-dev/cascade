using System.Text.Json.Nodes;
using Cascade.Model.Serialization;

namespace Cascade.Generation.Tests;

/// <summary>Curated examples, optionally edited through their JSON, and the tested profiles.</summary>
internal static class Examples
{
    private static readonly string Root = Path.Combine(AppContext.BaseDirectory, "documents", "examples");

    public const string Version = "0.1.0";

    public static readonly string[] Names = ["ecommerce", "flash-sale", "notifications", "wallet"];

    public static readonly string[] Profiles = ["recommended", "controllers-dapper", "minimal-dapper", "controllers-efcore"];

    public static TheoryData<string> All() => new(Names);

    public static TheoryData<string, string> AllWithProfiles()
    {
        var data = new TheoryData<string, string>();
        foreach (string name in Names)
        {
            foreach (string profile in Profiles)
            {
                data.Add(name, profile);
            }
        }

        return data;
    }

    public static CascadeDocument Load(string name, Action<JsonObject>? change = null)
    {
        JsonObject json = JsonNode.Parse(File.ReadAllText(Path.Combine(Root, $"{name}.cascade.json")))!.AsObject();
        change?.Invoke(json);
        return CascadeDocumentSerializer.Deserialize(json.ToJsonString());
    }

    public static JsonObject Implementation(this JsonObject document) => document["implementation"]!.AsObject();

    public static JsonObject Global(this JsonObject document) => document.Implementation()["global"]!.AsObject();

    public static JsonObject Choice(string category, string option) => new() { ["category"] = category, ["option"] = option };

    public static JsonObject Pin(string packageId, string version) => new() { ["packageId"] = packageId, ["version"] = version };

    public static JsonObject Override(string nodeId, JsonArray options, JsonArray? pins = null) =>
        new() { ["nodeId"] = nodeId, ["options"] = options, ["packageVersions"] = pins ?? [] };

    public static JsonObject Node(this JsonObject document, string id) =>
        document["nodes"]!.AsArray().Select(n => n!.AsObject()).Single(n => (string)n["id"]! == id);
}
