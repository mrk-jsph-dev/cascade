using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Cascade.Model.Serialization;
using Cascade.Planning.Comparison;

namespace Cascade.Planning.Tests;

/// <summary>What the comparison of two versions of a design reports, and that nothing goes unreported.</summary>
public sealed class DesignComparisonTests
{
    private static readonly string Root = AppContext.BaseDirectory;

    // Which project wrote the document, when it was saved and how each page was last viewed.
    private static readonly string[] NotCompared =
        ["document.id", "document.format", "document.schemaVersion", "document.createdAt", "document.updatedAt", "createdWith.app", "createdWith.engine", "viewport.x", "viewport.y", "viewport.zoom", "groups.collapsed", "layout.collapsed"];

    // Ids that are also ordinary words a designer's text or a label may use.
    private static readonly string[] PlainWords = ["overview", "baseline"];

    public static TheoryData<string> Documents()
    {
        var data = new TheoryData<string>();
        foreach (string file in Files())
        {
            data.Add(Path.GetRelativePath(Root, file));
        }

        return data;
    }

    [Fact]
    public void Describes_the_edits_between_two_versions()
    {
        DesignComparison comparison = DesignComparer.Compare(Load("fixtures/compare/before.cascade.json"), Load("fixtures/compare/after.cascade.json"));

        Assert.Equal(
            [
                "Components | changed Service Orders | changed Name: Order Service > Orders",
                "Components | changed Service Orders | changed Replicas: 3 > 5",
                "Components | changed Service Orders | changed Data access: EF Core > Dapper",
                "Components | added Web app Admin console",
                "Components | removed Mobile app Mobile app",
                "Connections | removed Uses connection Mobile app → API Gateway",
                "Decisions, constraints and assumptions | changed Decision Outbox for order events | changed Status: Proposed > Accepted",
                "Decisions, constraints and assumptions | added Constraint Customer data stays in the EU.",
                "Deployment and pipeline | changed Deployment Target | added Cloud:  > Azure",
                "Deployment and pipeline | changed Deployment Target | changed Cloud: status: Not decided yet > Confirmed (set by the designer)",
                "Deployment and pipeline | added Environment Production",
                "Simulation | changed Scenario Steady load | changed Traffic from Shoppers: Pattern: random (Poisson), 120 requests/s on average > random (Poisson), 200 requests/s on average",
            ],
            Lines(comparison));
        Assert.Equal(new LayoutComparison { Moved = 1, Restyled = 1, Reordered = 0 }, comparison.Layout);
        Assert.False(comparison.Identical);
    }

    [Theory]
    [MemberData(nameof(Documents))]
    public void A_design_does_not_differ_from_itself(string path)
    {
        DesignComparison comparison = DesignComparer.Compare(Load(path), Load(path));
        Assert.True(comparison.Identical);
        Assert.Empty(comparison.Areas);
    }

    /// <summary>
    /// Changes each kind of property in the shared documents on its own. Every change has to be
    /// reported, by a label and not by the property's name.
    /// </summary>
    [Fact]
    public void Every_property_that_changes_is_reported_with_a_label()
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var missed = new List<string>();
        var unlabelled = new SortedSet<string>(StringComparer.Ordinal);
        foreach (string file in Files())
        {
            JsonObject original = Tree(file);
            foreach ((string key, string pointer) in Leaves(original, "document", string.Empty).ToList())
            {
                if (!seen.Add(key) || NotCompared.Contains(key))
                {
                    continue;
                }

                JsonObject changed = original.DeepClone().AsObject();
                Change(changed, pointer);
                if (DesignComparer.Compare(original, changed, unlabelled).Identical)
                {
                    missed.Add($"{key} at {pointer} in {Path.GetFileName(file)}");
                }

                Assert.False(DesignComparer.Compare(changed, original, unlabelled).Identical, $"{key} is not reported the other way round.");
            }
        }

        Assert.Empty(missed);
        Assert.Empty(unlabelled);

        // The documents above have to use every property of the schema, or a new one could be forgotten.
        HashSet<string> names = [.. seen.Select(key => key[(key.IndexOf('.', StringComparison.Ordinal) + 1)..])];
        Assert.Empty(SchemaProperties().Except(names, StringComparer.Ordinal));
    }

    [Fact]
    public void Swapping_the_versions_swaps_added_and_removed()
    {
        CascadeDocument[] documents = [.. Files().Select(f => Load(Path.GetRelativePath(Root, f)))];
        for (int i = 1; i < documents.Length; i++)
        {
            DesignComparison forward = DesignComparer.Compare(documents[i - 1], documents[i]);
            DesignComparison back = DesignComparer.Compare(documents[i], documents[i - 1]);
            Assert.Equal(Count(forward, ChangeKind.Added), Count(back, ChangeKind.Removed));
            Assert.Equal(Count(forward, ChangeKind.Removed), Count(back, ChangeKind.Added));
            Assert.Equal(Count(forward, ChangeKind.Changed), Count(back, ChangeKind.Changed));
            Assert.Equal(forward.Layout, back.Layout);
        }
    }

    [Fact]
    public void No_text_shows_a_model_id()
    {
        string[] files = [.. Files()];
        for (int i = 1; i < files.Length; i++)
        {
            JsonObject before = Tree(files[i - 1]);
            JsonObject after = Tree(files[i]);
            string[] ids = [.. Ids(before).Concat(Ids(after)).Distinct(StringComparer.Ordinal).Where(id => !PlainWords.Contains(id))];
            string[] lines = Lines(DesignComparer.Compare(before, after, unlabelled: null));
            var pattern = new Regex($@"(?<![\w-])({string.Join('|', ids.Select(Regex.Escape))})(?![\w-])");
            // A designer may use an id's word in a text of their own, so only added words count.
            string words = before.ToJsonString() + after.ToJsonString();
            Assert.DoesNotContain(lines, line => pattern.Match(line) is { Success: true } match && !Regex.IsMatch(words, $@"[^""\w-]{Regex.Escape(match.Value)}(?![\w-])|(?<![\w-]){Regex.Escape(match.Value)}[^""\w-]"));
        }
    }

    [Fact]
    public void Layout_only_edits_are_counted_and_not_listed()
    {
        JsonObject before = Tree(Path.Combine(Root, "fixtures/compare/before.cascade.json"));
        JsonObject after = before.DeepClone().AsObject();
        JsonArray positions = after["pages"]![0]!["layout"]!["nodes"]!.AsArray();
        positions[0]!["x"] = positions[0]!["x"]!.GetValue<int>() + 10;
        after["nodes"]![0]!["color"] = "red";
        after["nodes"]![0]!["style"] = new JsonObject { ["bold"] = true };
        JsonNode first = after["nodes"]![0]!;
        after["nodes"]!.AsArray().RemoveAt(0);
        after["nodes"]!.AsArray().Add(first);

        DesignComparison comparison = DesignComparer.Compare(before, after, unlabelled: null);
        Assert.False(comparison.Identical);
        Assert.Empty(comparison.Areas);
        Assert.Equal(new LayoutComparison { Moved = 1, Restyled = 1, Reordered = 1 }, comparison.Layout);
    }

    [Fact]
    public void A_recolored_service_or_stage_is_layout_and_not_a_decision()
    {
        JsonObject before = Tree(Path.Combine(Root, "fixtures/delivery/pipeline-azure.cascade.json"));
        JsonObject after = before.DeepClone().AsObject();
        JsonNode delivery = after["design"]!["delivery"]!;
        delivery["services"]![0]!["color"] = "pink";
        delivery["pipeline"]!["stages"]![0]!["style"] = new JsonObject { ["italic"] = true };

        DesignComparison comparison = DesignComparer.Compare(before, after, unlabelled: null);
        Assert.Empty(comparison.Areas);
        Assert.Equal(new LayoutComparison { Moved = 0, Restyled = 2, Reordered = 0 }, comparison.Layout);
    }

    [Fact]
    public void Lists_report_what_came_what_went_and_a_new_order()
    {
        JsonObject before = Tree(Path.Combine(Root, "fixtures/compare/before.cascade.json"));
        JsonObject after = before.DeepClone().AsObject();
        JsonObject requirement = after["design"]!["qualityRequirements"]![0]!.AsObject();
        requirement["implementation"]!.AsArray().Add("Third");
        JsonArray mechanisms = requirement["mechanisms"]!.AsArray();
        string moved = mechanisms[0]!.GetValue<string>();
        mechanisms.RemoveAt(0);
        mechanisms.Add(moved);

        string[] lines = Lines(DesignComparer.Compare(before, after, unlabelled: null));
        Assert.Equal(2, lines.Length);
        Assert.StartsWith("System and applications | changed System E-commerce", lines[0], StringComparison.Ordinal);
        Assert.Contains("mechanisms: order", lines[0], StringComparison.Ordinal);
        Assert.EndsWith("| added Data consistency requirement: implementation guidance:  > Third", lines[1], StringComparison.Ordinal);
    }

    [Fact]
    public void A_part_replaced_by_one_with_the_same_name_does_not_read_as_unchanged()
    {
        JsonObject before = Tree(Path.Combine(Root, "fixtures/compare/before.cascade.json"));
        before["nodes"]![3]!["name"] = before["nodes"]![4]!["name"]!.GetValue<string>();
        JsonObject after = before.DeepClone().AsObject();
        after["edges"]![2]!["target"]!["nodeId"] = after["nodes"]![4]!["id"]!.GetValue<string>();

        Assert.Contains("(a different one with the same name)", Assert.Single(Lines(DesignComparer.Compare(before, after, unlabelled: null))), StringComparison.Ordinal);
    }

    [Fact]
    public void Designer_text_stays_as_written()
    {
        const string Hostile = "<img src=x onerror=alert(1)> **bold** ${{ secrets.X }}";
        JsonObject before = Tree(Path.Combine(Root, "fixtures/compare/before.cascade.json"));
        JsonObject after = before.DeepClone().AsObject();
        after["nodes"]![0]!["name"] = Hostile;
        ComparisonItem item = Assert.Single(Assert.Single(DesignComparer.Compare(before, after, unlabelled: null).Areas).Items);
        Assert.Equal(Hostile, item.Name);
        Assert.Equal(Hostile, Assert.Single(item.Values).After);
    }

    [Fact]
    public void The_result_does_not_depend_on_the_culture()
    {
        CascadeDocument before = Load("fixtures/compare/before.cascade.json");
        CascadeDocument after = Load("fixtures/model/full.cascade.json");
        string Json() => JsonSerializer.Serialize(DesignComparer.Compare(before, after), PlanningJsonContext.Default.DesignComparison);
        string expected = Json();
        CultureInfo original = CultureInfo.CurrentCulture;
        try
        {
            foreach (string culture in (string[])["de-DE", "tr-TR", "ar-SA"])
            {
                CultureInfo.CurrentCulture = new CultureInfo(culture);
                Assert.Equal(expected, Json());
            }
        }
        finally
        {
            CultureInfo.CurrentCulture = original;
        }
    }

    [Theory]
    [MemberData(nameof(Documents))]
    public void Kinds_have_the_names_the_plan_uses(string path)
    {
        CascadeDocument document = Load(path);
        JsonObject tree = Tree(Path.Combine(Root, path));
        Assert.Equal(document.Nodes.Select(Labels.PlanLabels.NodeKind), tree["nodes"]!.AsArray().Select(n => ComparisonLabels.NodeKind(n!["kind"]!.GetValue<string>())));
        Assert.Equal(document.Edges.Select(Labels.PlanLabels.EdgeKind), tree["edges"]!.AsArray().Select(e => ComparisonLabels.EdgeKind(e!["kind"]!.GetValue<string>())));
    }

    internal static IEnumerable<string> Files() =>
        ((string[])["fixtures/compare", "fixtures/model", "fixtures/readiness", "fixtures/release", "fixtures/generated", "fixtures/designs", "examples", "templates"])
            .SelectMany(folder => Directory.GetFiles(Path.Combine(Root, folder), "*.cascade.json").Order(StringComparer.Ordinal))
            .Append(Path.Combine(Root, "fixtures", "annotations.cascade.json"));

    internal static CascadeDocument Load(string path) => CascadeDocumentSerializer.Deserialize(File.ReadAllText(Path.Combine(Root, path)));

    internal static JsonObject Tree(string path) => JsonNode.Parse(File.ReadAllText(path))!.AsObject();

    private static int Count(DesignComparison comparison, ChangeKind change) => comparison.Areas.Sum(a => a.Items.Count(i => i.Change == change));

    private static string[] Lines(DesignComparison comparison) =>
    [
        .. from area in comparison.Areas
           from item in area.Items
           let head = $"{area.Title} | {Word(item.Change)} {item.Type} {item.Name}"
           from line in item.Values.Count == 0 ? [head] : item.Values.Select(v => $"{head} | {Word(v.Change)} {v.Label}: {v.Before} > {v.After}")
           select line,
    ];

    private static string Word(ChangeKind change) => change switch { ChangeKind.Added => "added", ChangeKind.Removed => "removed", _ => "changed" };

    // Every value with the property that holds it and the property its object is in.
    internal static IEnumerable<(string Key, string Pointer)> Leaves(JsonNode? node, string owner, string pointer) => node switch
    {
        JsonObject o => o.SelectMany(p => p.Value is JsonObject or JsonArray
            ? Leaves(p.Value, p.Key, $"{pointer}/{p.Key}")
            : p.Key == "id" && owner is not ("document" or "start" or "end") ? [] : [($"{owner}.{p.Key}", $"{pointer}/{p.Key}")]),
        JsonArray a => a.SelectMany((item, i) => item is JsonObject ? Leaves(item, owner, $"{pointer}/{i}") : [($"list.{owner}", $"{pointer}/{i}")]),
        _ => [],
    };

    internal static void Change(JsonObject document, string pointer)
    {
        string[] path = pointer.Split('/')[1..];
        JsonNode parent = path[..^1].Aggregate((JsonNode)document, (node, step) => node is JsonArray a ? a[int.Parse(step, CultureInfo.InvariantCulture)]! : node[step]!);
        JsonNode? old = parent is JsonArray list ? list[int.Parse(path[^1], CultureInfo.InvariantCulture)] : parent[path[^1]];
        JsonNode? changed = old?.GetValueKind() switch
        {
            JsonValueKind.True => false,
            JsonValueKind.False => true,
            JsonValueKind.Number => old.GetValue<double>() + 1,
            JsonValueKind.String => old.GetValue<string>() + "-changed",
            _ => "changed",
        };
        if (parent is JsonArray items)
        {
            items[int.Parse(path[^1], CultureInfo.InvariantCulture)] = changed;
        }
        else
        {
            parent[path[^1]] = changed;
        }
    }

    private static IEnumerable<string> SchemaProperties()
    {
        JsonObject schema = Tree(Path.Combine(Root, "schema", "cascade.schema.json"));
        IEnumerable<JsonNode?> types = schema["$defs"]!.AsObject().Select(d => d.Value).Append(schema);
        return types
            .SelectMany(t => t!["properties"] is JsonObject properties ? properties.AsEnumerable() : [])
            .Where(p => !IsContainer(schema, p.Value!))
            .Select(p => p.Key)
            .Except(["id"], StringComparer.Ordinal)
            .Distinct(StringComparer.Ordinal);
    }

    // Objects, and lists of objects, are covered by the properties inside them.
    private static bool IsContainer(JsonObject schema, JsonNode type)
    {
        if (type["$ref"] is { } reference)
        {
            return IsContainer(schema, schema["$defs"]![reference.GetValue<string>().Split('/')[^1]]!);
        }

        return type["properties"] is not null || type["oneOf"] is not null || type["anyOf"] is not null
            || type["type"]?.ToJsonString() == "\"object\""
            || (type["items"] is { } items && IsContainer(schema, items));
    }

    private static IEnumerable<string> Ids(JsonNode? node) => node switch
    {
        JsonObject o => o.SelectMany(p => p.Key == "id" && p.Value is JsonValue value && value.TryGetValue(out string? id) ? [id] : Ids(p.Value)),
        JsonArray a => a.SelectMany(Ids),
        _ => [],
    };
}
