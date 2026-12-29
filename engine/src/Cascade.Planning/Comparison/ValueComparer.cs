using System.Text.Json.Nodes;

namespace Cascade.Planning.Comparison;

/// <summary>
/// Compares two objects of a document property by property and writes the differences as labelled
/// values. Every property is either listed as ignored or reported, so one the label table does not
/// know still shows, under its own name.
/// </summary>
internal sealed class ValueComparer(DocumentNames before, DocumentNames after, ICollection<string>? unlabelled)
{
    private const string SameName = " (a different one with the same name)";
    private const int TitleLength = 40;

    private readonly ValueText _before = new(before);
    private readonly ValueText _after = new(after);

    public int Moved { get; private set; }

    public int Restyled { get; private set; }

    public int Reordered { get; private set; }

    /// <summary>Compares every property except the ones in <paramref name="except"/>, which the caller compares itself.</summary>
    public void Object(string owner, JsonObject? old, JsonObject? current, string prefix, List<ValueChange> values, params ReadOnlySpan<string> except)
    {
        bool moved = false;
        bool restyled = false;
        // The short name is made from the name, so it is only worth a line when it changed alone.
        bool renamed = !JsonNode.DeepEquals(old?["name"], current?["name"]);
        foreach (string property in Properties(old, current))
        {
            if (ComparisonLabels.IsIgnored(property) || except.Contains(property) || (renamed && property == "slug")
                || JsonNode.DeepEquals(old?[property], current?[property]))
            {
                continue;
            }

            if (ComparisonLabels.IsStyle(owner, property))
            {
                restyled = true;
            }
            else if (ComparisonLabels.IsPosition(owner, property))
            {
                moved = true;
            }
            else
            {
                int first = values.Count;
                Property(owner, property, old, current, prefix, values);
                for (int i = first; i < values.Count && ComparisonLabels.IsModeling(property); i++)
                {
                    values[i] = values[i] with { Modeling = true };
                }
            }
        }

        Restyled += restyled ? 1 : 0;
        Moved += moved ? 1 : 0;
    }

    /// <summary>
    /// Compares lists of parts that keep their identity, such as operations or technologies.
    /// </summary>
    /// <param name="list">The property that holds the list.</param>
    /// <param name="old">The older parts.</param>
    /// <param name="current">The newer parts.</param>
    /// <param name="prefix">Label of what the parts belong to, or empty.</param>
    /// <param name="values">Receives the differences.</param>
    /// <param name="ordered">Whether the order means something, as it does for steps.</param>
    public void Parts(string list, IReadOnlyList<JsonObject> old, IReadOnlyList<JsonObject> current, string prefix, List<ValueChange> values, bool ordered)
    {
        string key = KeyOf(list, old, current);
        Matched matched = Matched.By(key, old, current);
        foreach ((JsonObject? was, JsonObject now) in matched.Current)
        {
            string label = Join(prefix, Title(list, now, after));
            if (was is null)
            {
                values.Add(new ValueChange { Label = label, Change = ChangeKind.Added, After = Summary(list, now, _after) });
            }
            else
            {
                Object(list, was, now, label, values);
            }
        }

        foreach (JsonObject gone in matched.Removed)
        {
            values.Add(new ValueChange { Label = Join(prefix, Title(list, gone, before)), Change = ChangeKind.Removed, Before = Summary(list, gone, _before) });
        }

        if (!matched.SameOrder)
        {
            if (ordered)
            {
                string label = Join(prefix, $"Order of {(list == "steps" ? "steps" : list)}");
                Changed(label, string.Join(", ", matched.OldOrder.Select(o => Title(list, o, before))), string.Join(", ", matched.CurrentOrder.Select(o => Title(list, o, after))), values);
            }
            else
            {
                Reordered++;
            }
        }
    }

    /// <summary>Compares lists of plain entries, such as responsibilities, and reports each entry that came or went.</summary>
    public void Lines(string property, JsonNode? old, JsonNode? current, string label, List<ValueChange> values)
    {
        List<string> was = [.. Entries(old).Select(e => _before.Entry(property, e))];
        List<string> now = [.. Entries(current).Select(e => _after.Entry(property, e))];
        List<string> removed = Without(was, now);
        List<string> added = Without(now, was);
        values.AddRange(added.Select(text => new ValueChange { Label = label, Change = ChangeKind.Added, After = text }));
        values.AddRange(removed.Select(text => new ValueChange { Label = label, Change = ChangeKind.Removed, Before = text }));

        List<string> oldOrder = Without(was, removed);
        List<string> newOrder = Without(now, added);
        if (!oldOrder.SequenceEqual(newOrder, StringComparer.Ordinal))
        {
            Changed(Join(label, "order"), string.Join("; ", oldOrder), string.Join("; ", newOrder), values);
        }
        else if (added.Count == 0 && removed.Count == 0)
        {
            Changed(label, string.Join("; ", was), string.Join("; ", now), values);
        }
    }

    /// <summary>Compares which parts a page shows and where; parts only one version has are not repeated here.</summary>
    public void Placements(string table, string idProperty, JsonNode? old, JsonNode? current, IReadOnlySet<string> inBoth, string label, List<ValueChange> values)
    {
        JsonObject[] was = [.. Json.Items(old).Where(p => inBoth.Contains(Json.Text(p, idProperty) ?? string.Empty))];
        JsonObject[] now = [.. Json.Items(current).Where(p => inBoth.Contains(Json.Text(p, idProperty) ?? string.Empty))];
        Matched matched = Matched.By(idProperty, was, now);
        foreach ((JsonObject? previous, JsonObject placed) in matched.Current)
        {
            if (previous is null)
            {
                values.Add(new ValueChange { Label = label, Change = ChangeKind.Added, After = after.Of(table, Json.Text(placed, idProperty)) });
            }
            else if (!SamePlace(previous, placed))
            {
                Moved++;
            }
        }

        values.AddRange(matched.Removed.Select(p => new ValueChange { Label = label, Change = ChangeKind.Removed, Before = before.Of(table, Json.Text(p, idProperty)) }));
        Reordered += matched.SameOrder ? 0 : 1;
    }

    // Whether a page shows a group as one card is how it was last viewed, not a change of the design.
    private static bool SamePlace(JsonObject old, JsonObject current) =>
        Places(old).Count() == Places(current).Count() && Places(old).All(p => JsonNode.DeepEquals(p.Value, current[p.Key]));

    private static IEnumerable<KeyValuePair<string, JsonNode?>> Places(JsonObject item) => item.Where(p => p.Key != "collapsed");

    /// <summary>Records that a list without a meaningful order was reordered.</summary>
    public void CountReordered() => Reordered++;

    private static IEnumerable<string> Properties(JsonObject? old, JsonObject? current)
    {
        IEnumerable<string> newer = current?.Select(p => p.Key) ?? [];
        return newer.Concat((old?.Select(p => p.Key) ?? []).Where(key => current?.ContainsKey(key) != true));
    }

    private void Property(string owner, string property, JsonObject? old, JsonObject? current, string prefix, List<ValueChange> values)
    {
        string? known = ComparisonLabels.Find(owner, property);
        if (known is null)
        {
            unlabelled?.Add($"{owner}.{property}");
        }

        string label = Join(prefix, known ?? ComparisonLabels.Humanize(property));
        JsonNode? was = old?[property];
        JsonNode? now = current?[property];
        if (property == "decision" || property.EndsWith("Decision", StringComparison.Ordinal))
        {
            Decision(was as JsonObject, now as JsonObject, label, values);
        }
        else if (was is JsonArray || now is JsonArray)
        {
            if (Json.Items(was).Concat(Json.Items(now)).Any(i => i.ContainsKey("id")))
            {
                Parts(property, [.. Json.Items(was)], [.. Json.Items(now)], prefix, values, ordered: property != "annotations");
            }
            else
            {
                Lines(property, was, now, label, values);
            }
        }
        else if ((was is JsonObject || now is JsonObject) && !ValueText.IsPhrase(owner, property))
        {
            Object(property, was as JsonObject, now as JsonObject, label, values);
        }
        else if ((owner, property) is ("technologies", "choice"))
        {
            Value(label, was is null ? null : ValueText.Choice(old!), now is null ? null : ValueText.Choice(current!), values);
        }
        else
        {
            Value(label, _before.Of(owner, property, was), _after.Of(owner, property, now), values);
        }
    }

    private void Decision(JsonObject? old, JsonObject? current, string label, List<ValueChange> values)
    {
        string? was = old is null ? null : ValueText.Decision(old);
        string? now = current is null ? null : ValueText.Decision(current);
        if (was != now)
        {
            Value(Join(label, "status"), was, now, values);
        }

        Object("decision", old, current, label, values, "status", "source");
    }

    private static void Value(string label, string? was, string? now, List<ValueChange> values)
    {
        if (was is null || now is null)
        {
            values.Add(new ValueChange { Label = label, Change = was is null ? ChangeKind.Added : ChangeKind.Removed, Before = was, After = now });
        }
        else
        {
            Changed(label, was, now, values);
        }
    }

    // Two different parts can have one name; without a remark the line would read "Orders → Orders".
    private static void Changed(string label, string was, string now, List<ValueChange> values) =>
        values.Add(new ValueChange { Label = label, Change = ChangeKind.Changed, Before = was, After = was == now ? now + SameName : now });

    // A technology or pattern is known by what it decides, so choosing it anew is a change of the
    // same thing. The id is used where that would match two entries.
    private static string KeyOf(string list, IReadOnlyList<JsonObject> old, IReadOnlyList<JsonObject> current)
    {
        string? natural = list switch { "technologies" => "capability", "patterns" => "pattern", _ => null };
        return natural is not null && IsUnique(old, natural) && IsUnique(current, natural) ? natural : "id";
    }

    private static bool IsUnique(IReadOnlyList<JsonObject> items, string property) =>
        items.Select(i => Json.Text(i, property)).Distinct(StringComparer.Ordinal).Count() == items.Count;

    private static string Title(string list, JsonObject item, DocumentNames names) => list switch
    {
        "operations" => $"Operation {Json.Name(item)}",
        "channels" => $"{ComparisonLabels.Humanize(Json.Text(item, "type"))} {Json.Name(item)}",
        "modules" => $"Module {Json.Name(item)}",
        "dependencyRules" => $"Dependency rule {names.Of("module", Json.Text(item, "fromModuleId"))} → {names.Of("module", Json.Text(item, "toModuleId"))}",
        "technologies" => ComparisonLabels.Capability(Json.Text(item, "capability")),
        "patterns" => $"{ComparisonLabels.Pattern(Json.Text(item, "pattern"))} pattern",
        "qualityRequirements" => $"{ComparisonLabels.Quality(Json.Text(item, "attribute"))} requirement",
        "services" => "Hosting",
        "steps" => $"Step {StepName(item)}",
        "traffic" => $"Traffic from {names.Of("node", Json.Text(item, "sourceNodeId"))}",
        "faults" => $"{ComparisonLabels.Token("faults", "type", Json.Text(item, "type") ?? string.Empty)} fault",
        "annotations" when Json.Text(item, "text") is { Length: > 0 } text => $"{ComparisonLabels.Humanize(Json.Text(item, "shape"))} “{Shorten(text)}”",
        "annotations" => ComparisonLabels.Humanize(Json.Text(item, "shape")),
        _ => Json.Name(item),
    };

    private static string? Summary(string list, JsonObject item, ValueText text)
    {
        string? summary = list switch
        {
            "operations" => text.Trigger(item["trigger"]),
            "modules" => Json.Text(item, "responsibility"),
            "dependencyRules" => ComparisonLabels.Humanize(Json.Text(item, "rule")),
            "technologies" when item["choice"] is not null => ValueText.Choice(item),
            "technologies" => ValueText.Decision(item["decision"]),
            "patterns" => Json.Text(item, "purpose"),
            "qualityRequirements" => Json.Text(item, "requirement"),
            "services" => text.Of(list, "mappingId", item["mappingId"]) ?? ValueText.Decision(item["decision"]),
            "steps" => Json.Text(item, "command"),
            "traffic" => text.Of(list, "pattern", item["pattern"]),
            "faults" => text.Of(list, "target", item["target"]) ?? text.Of(list, "nodeId", item["nodeId"]) ?? text.Of(list, "edgeId", item["edgeId"]),
            _ => null,
        };
        return string.IsNullOrEmpty(summary) ? null : summary;
    }

    private static string StepName(JsonObject step) => Json.Name(step) is { Length: > 0 } name
        ? name
        : ComparisonLabels.Token("steps", "action", Json.Text(step, "action") ?? string.Empty);

    private static string Shorten(string text)
    {
        string line = text.ReplaceLineEndings(" ");
        // A cut between the halves of a surrogate pair would leave text that is not valid Unicode.
        int end = line.Length > TitleLength && char.IsHighSurrogate(line[TitleLength - 1]) ? TitleLength - 1 : TitleLength;
        return line.Length <= TitleLength ? line : line[..end].TrimEnd() + "…";
    }

    private static string Join(string prefix, string label) =>
        prefix.Length == 0 ? label : label.Length == 0 ? prefix : $"{prefix}: {label}";

    private static JsonArray Entries(JsonNode? array) => array as JsonArray ?? [];

    // The entries left when each entry of `taken` is removed once, in their order.
    private static List<string> Without(List<string> entries, List<string> taken)
    {
        var rest = new List<string>(taken);
        return [.. entries.Where(entry => !rest.Remove(entry))];
    }
}
