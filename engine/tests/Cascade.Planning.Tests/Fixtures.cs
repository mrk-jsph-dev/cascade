using System.Text.Json.Nodes;
using Cascade.Model.Serialization;

namespace Cascade.Planning.Tests;

/// <summary>The shared readiness fixtures from packages/model, and edits of them.</summary>
internal static class Fixtures
{
    public static readonly string Root = Path.Combine(AppContext.BaseDirectory, "fixtures", "readiness");

    public static string Text(string name) => File.ReadAllText(Path.Combine(Root, $"{name}.cascade.json"));

    public static CascadeDocument Load(string name) => CascadeDocumentSerializer.Deserialize(Text(name));

    /// <summary>Loads a fixture, applies <paramref name="change"/> to its JSON, and parses the result.</summary>
    public static CascadeDocument Mutate(string name, Action<JsonObject> change)
    {
        JsonObject json = JsonNode.Parse(Text(name))!.AsObject();
        change(json);
        return CascadeDocumentSerializer.Deserialize(json.ToJsonString());
    }
}
