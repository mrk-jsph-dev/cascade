using System.Text.Json.Nodes;

namespace Cascade.Planning.Comparison;

/// <summary>Reads parts of a document tree that may be absent.</summary>
internal static class Json
{
    public static IEnumerable<JsonObject> Items(JsonNode? array) =>
        array is JsonArray items ? items.OfType<JsonObject>() : [];

    public static IEnumerable<string> Strings(JsonNode? array) =>
        array is JsonArray items ? items.OfType<JsonValue>().Select(v => v.ToString()) : [];

    public static string? Text(JsonNode? node, string property) =>
        node is JsonObject o && o[property] is JsonValue value && value.TryGetValue(out string? text) ? text : null;

    public static string Name(JsonObject item) => Text(item, "name") ?? string.Empty;
}
