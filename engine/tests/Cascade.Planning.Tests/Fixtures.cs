using System.Text.Json.Nodes;
using Cascade.Model.Serialization;

namespace Cascade.Planning.Tests;

/// <summary>The shared readiness fixtures from packages/model, and edits of them.</summary>
internal static class Fixtures
{
    public static readonly string Root = Path.Combine(AppContext.BaseDirectory, "fixtures", "readiness");

    private static readonly string DeliveryRoot = Path.Combine(AppContext.BaseDirectory, "fixtures", "delivery");

    /// <summary>A readiness fixture, or the delivery fixture with that name.</summary>
    public static string Text(string name) =>
        File.ReadAllText(Path.Combine(File.Exists(Path.Combine(Root, $"{name}.cascade.json")) ? Root : DeliveryRoot, $"{name}.cascade.json"));

    public static CascadeDocument Load(string name) => CascadeDocumentSerializer.Deserialize(Text(name));

    /// <summary>A fixture whose deploy stages each end with a command of the designer's own that deploys.</summary>
    public static CascadeDocument WithDeployCommand(string name) => Mutate(name, json =>
    {
        foreach (JsonNode? stage in json["design"]!["delivery"]!["pipeline"]!["stages"]!.AsArray().Where(s => (string)s!["kind"]! == "deploy"))
        {
            stage!["steps"]!.AsArray().Add(new JsonObject { ["id"] = $"{stage["id"]}-own", ["action"] = "run", ["command"] = "./deploy.sh" });
        }
    });

    /// <summary>Loads a fixture, applies <paramref name="change"/> to its JSON, and parses the result.</summary>
    public static CascadeDocument Mutate(string name, Action<JsonObject> change)
    {
        JsonObject json = JsonNode.Parse(Text(name))!.AsObject();
        change(json);
        return CascadeDocumentSerializer.Deserialize(json.ToJsonString());
    }
}
