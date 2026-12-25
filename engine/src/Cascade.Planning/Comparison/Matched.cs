using System.Globalization;
using System.Text.Json.Nodes;

namespace Cascade.Planning.Comparison;

/// <summary>The parts of two lists, paired by the value of one property.</summary>
internal sealed record Matched(
    IReadOnlyList<(JsonObject? Old, JsonObject Current)> Current,
    IReadOnlyList<JsonObject> Removed,
    IReadOnlyList<JsonObject> OldOrder,
    IReadOnlyList<JsonObject> CurrentOrder,
    bool SameOrder)
{
    /// <summary>
    /// Pairs the lists. The order is compared over the parts both lists have, so adding or removing a
    /// part does not count as reordering the rest.
    /// </summary>
    public static Matched By(string property, IReadOnlyList<JsonObject> old, IReadOnlyList<JsonObject> current)
    {
        (string Key, JsonObject Item)[] oldKeyed = Keyed(property, old);
        (string Key, JsonObject Item)[] currentKeyed = Keyed(property, current);
        var oldByKey = oldKeyed.ToDictionary(k => k.Key, k => k.Item, StringComparer.Ordinal);
        var currentKeys = currentKeyed.Select(k => k.Key).ToHashSet(StringComparer.Ordinal);
        (string Key, JsonObject Item)[] oldOrder = [.. oldKeyed.Where(k => currentKeys.Contains(k.Key))];
        (string Key, JsonObject Item)[] currentOrder = [.. currentKeyed.Where(k => oldByKey.ContainsKey(k.Key))];
        return new Matched(
            [.. currentKeyed.Select(k => (oldByKey.GetValueOrDefault(k.Key), k.Item))],
            [.. oldKeyed.Where(k => !currentKeys.Contains(k.Key)).Select(k => k.Item)],
            [.. oldOrder.Select(k => k.Item)],
            [.. currentOrder.Select(k => k.Item)],
            oldOrder.Select(k => k.Key).SequenceEqual(currentOrder.Select(k => k.Key), StringComparer.Ordinal));
    }

    // The app refuses a document that repeats an id, but the command line can be given one. Numbering
    // the repeats pairs the first with the first and the second with the second.
    private static (string Key, JsonObject Item)[] Keyed(string property, IReadOnlyList<JsonObject> items)
    {
        var seen = new Dictionary<string, int>(StringComparer.Ordinal);
        var keyed = new (string, JsonObject)[items.Count];
        for (int i = 0; i < items.Count; i++)
        {
            string value = Json.Text(items[i], property) ?? string.Empty;
            int count = seen[value] = seen.GetValueOrDefault(value) + 1;
            keyed[i] = (string.Create(CultureInfo.InvariantCulture, $"{count}:{value}"), items[i]);
        }

        return keyed;
    }
}
