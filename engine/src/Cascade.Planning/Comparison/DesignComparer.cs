using System.Text.Json.Nodes;
using Cascade.Model.Serialization;

namespace Cascade.Planning.Comparison;

/// <summary>
/// Finds what differs between two versions of a design and describes it with the designer's names.
/// Parts are matched by id, so a renamed component is a change and not a removal and an addition.
/// </summary>
public static class DesignComparer
{
    /// <summary>Compares two versions of a design.</summary>
    /// <param name="before">The older version.</param>
    /// <param name="after">The newer version.</param>
    public static DesignComparison Compare(CascadeDocument before, CascadeDocument after) => Compare(Tree(before), Tree(after), unlabelled: null);

    /// <summary>Compares two document trees; <paramref name="unlabelled"/> receives the properties the label table does not know.</summary>
    internal static DesignComparison Compare(JsonObject before, JsonObject after, ICollection<string>? unlabelled) =>
        new Comparison(before, after, unlabelled).Build();

    private static JsonObject Tree(CascadeDocument document) => JsonNode.Parse(CascadeDocumentSerializer.Serialize(document))!.AsObject();

    private sealed class Comparison(JsonObject before, JsonObject after, ICollection<string>? unlabelled)
    {
        private static readonly string[] ScopedLists = ["technologies", "patterns", "qualityRequirements"];

        private readonly DocumentNames _before = new(before);
        private readonly DocumentNames _after = new(after);
        private readonly ValueComparer _values = new(new DocumentNames(before), new DocumentNames(after), unlabelled);
        private readonly List<ComparisonArea> _areas = [];

        // Services are listed on their own once either version uses the cloud design. Until then each
        // one stands for the component it runs, and its changes belong to that component.
        private readonly bool _cloud = UsesCloudDesign(before) || UsesCloudDesign(after);

        public DesignComparison Build()
        {
            Area("Components", [.. Components(), .. Listed("groups", "groups", _ => "Boundary")]);
            Area("Connections", Listed("edges", "edges", e => $"{ComparisonLabels.EdgeKind(Json.Text(e, "kind"))} connection", (names, e) => names.Of("edge", Json.Text(e, "id")), Scoped("connection")));
            Area("System and applications", [.. SystemItem(), .. Listed("design.applications", "applications", _ => "Application", null, Scoped("application"))]);
            Area("Decisions, constraints and assumptions", [
                .. Listed("design.decisions", "decisions", _ => "Decision", (_, d) => Json.Text(d, "title") ?? string.Empty, orderOf: "decisions"),
                .. Listed("design.constraints", "constraints", _ => "Constraint", Statement),
                .. Listed("design.assumptions", "assumptions", _ => "Assumption", Statement)]);
            Area("Data contracts", Listed("contracts", "contracts", _ => "Contract"));
            Area("Deployment and pipeline", [
                .. Single("Deployment", "Target", "delivery", "design.delivery", "environments", "services", "connections", "pipeline"),
                .. Listed("design.delivery.environments", "environments", _ => "Environment", orderOf: "environments"),
                .. Single("Pipeline", "Platform", "pipeline", "design.delivery.pipeline", "stages"),
                .. Listed("design.delivery.pipeline.stages", "stages", _ => "Pipeline stage", orderOf: "stages")]);
            if (_cloud)
            {
                Area("Cloud services", [
                    .. Listed("design.delivery.services", "services", _ => "Cloud service", (names, s) => names.Of("service", Json.Text(s, "id"))),
                    .. Listed("design.delivery.connections", "connections", _ => "Cloud connection", (names, c) => names.Of("cloudConnection", Json.Text(c, "id")))]);
            }

            Area("Pages and notes", Listed("pages", "pages", _ => "Page", null, PageLayout, "layout"));
            Area("Simulation", [
                .. Single("Simulation", "Settings", "simulation", "simulation", "scenarios"),
                .. Listed("simulation.scenarios", "scenarios", _ => "Scenario")]);
            Area("Other settings", Single("Settings", "Earlier implementation settings", "implementation", "implementation"));

            var layout = new LayoutComparison { Moved = _values.Moved, Restyled = _values.Restyled, Reordered = _values.Reordered };
            return new DesignComparison
            {
                Identical = _areas.Count == 0 && layout is { Moved: 0, Restyled: 0, Reordered: 0 },
                Areas = _areas,
                Layout = layout,
            };
        }

        private static bool UsesCloudDesign(JsonObject document) =>
            Json.Items(document["pages"]).Any(p => Json.Text(p, "kind") == "cloud")
            || Json.Items(At(document, "design.delivery.connections")).Any()
            || Json.Items(At(document, "design.delivery.services")).Any(s =>
                Json.Strings(s["nodeIds"]).Count() != 1 || Json.Items(s["environments"]).Any()
                || s.ContainsKey("name") || s.ContainsKey("customService") || s.ContainsKey("notes") || s.ContainsKey("groupId"));

        private static string Statement(DocumentNames names, JsonObject note) => Json.Text(note, "statement") ?? string.Empty;

        private static JsonNode? At(JsonObject document, string path) =>
            path.Split('.').Aggregate((JsonNode?)document, (node, property) => (node as JsonObject)?[property]);

        private void Area(string title, IEnumerable<ComparisonItem> items)
        {
            ComparisonItem[] found = [.. items];
            if (found.Length > 0)
            {
                _areas.Add(new ComparisonArea { Title = title, Items = found });
            }
        }

        private List<ComparisonItem> Components() =>
            Listed("nodes", "nodes", n => ComparisonLabels.NodeKind(Json.Text(n, "kind")), null, (was, now, values) =>
            {
                string id = Json.Text(now, "id")!;
                JsonNode? Responsibilities(JsonObject document) =>
                    Json.Items(At(document, "design.components")).FirstOrDefault(c => Json.Text(c, "nodeId") == id)?["responsibilities"];
                JsonNode? oldLines = Responsibilities(before);
                JsonNode? newLines = Responsibilities(after);
                // An entry without lines says the same as no entry.
                if (!JsonNode.DeepEquals(oldLines ?? new JsonArray(), newLines ?? new JsonArray()))
                {
                    _values.Lines("responsibilities", oldLines, newLines, "Responsibilities", values);
                }

                Scoped("component")(was, now, values);
                if (!_cloud)
                {
                    JsonObject[] Hosting(JsonObject document) => [.. Json.Items(At(document, "design.delivery.services")).Where(s => Json.Strings(s["nodeIds"]).Contains(id))];
                    _values.Parts("services", Hosting(before), Hosting(after), string.Empty, values, ordered: false);
                }
            });

        private IEnumerable<ComparisonItem> SystemItem()
        {
            var values = new List<ValueChange>();
            _values.Object("document", before, after, string.Empty, values, "nodes", "edges", "groups", "contracts", "pages", "simulation", "implementation", "design");
            _values.Object("design", before["design"] as JsonObject, after["design"] as JsonObject, string.Empty, values,
                "system", "components", "applications", "technologies", "patterns", "qualityRequirements", "decisions", "constraints", "assumptions", "delivery");
            _values.Object("system", At(before, "design.system") as JsonObject, At(after, "design.system") as JsonObject, string.Empty, values);
            ScopedTo("system", null, values);
            return Item("System", Json.Name(after), values);
        }

        // One part of the document that both versions always have.
        private IEnumerable<ComparisonItem> Single(string type, string name, string owner, string path, params string[] except)
        {
            var values = new List<ValueChange>();
            _values.Object(owner, At(before, path) as JsonObject, At(after, path) as JsonObject, string.Empty, values, except);
            return Item(type, name, values);
        }

        private static IEnumerable<ComparisonItem> Item(string type, string name, List<ValueChange> values) =>
            values.Count == 0 ? [] : [new ComparisonItem { Change = ChangeKind.Changed, Type = type, Name = name, Values = values }];

        private Action<JsonObject, JsonObject, List<ValueChange>> Scoped(string level) =>
            (_, now, values) => ScopedTo(level, Json.Text(now, "id"), values);

        private void ScopedTo(string level, string? targetId, List<ValueChange> values)
        {
            foreach (string list in ScopedLists)
            {
                JsonObject[] Within(JsonObject document) =>
                    [.. Json.Items(document["design"]?[list]).Where(i => Json.Text(i["scope"], "level") == level && Json.Text(i["scope"], "targetId") == targetId)];
                _values.Parts(list, Within(before), Within(after), string.Empty, values, ordered: false);
            }
        }

        private void PageLayout(JsonObject was, JsonObject now, List<ValueChange> values)
        {
            _values.Placements("node", "nodeId", was["layout"]?["nodes"], now["layout"]?["nodes"], InBoth("nodes"), "Component shown", values);
            _values.Placements("group", "groupId", was["layout"]?["groups"], now["layout"]?["groups"], InBoth("groups"), "Boundary shown", values);
            _values.Placements("service", "serviceId", was["layout"]?["services"], now["layout"]?["services"], InBoth("design.delivery.services"), "Cloud service shown", values);
            _values.Placements("stage", "stageId", was["layout"]?["stages"], now["layout"]?["stages"], InBoth("design.delivery.pipeline.stages"), "Pipeline stage shown", values);
            _values.Object("layout", was["layout"] as JsonObject, now["layout"] as JsonObject, string.Empty, values, "nodes", "groups", "services", "stages");
        }

        private HashSet<string> InBoth(string list)
        {
            IEnumerable<string> Ids(JsonObject document) => Json.Items(At(document, list)).Select(i => Json.Text(i, "id") ?? string.Empty);
            return Ids(before).Intersect(Ids(after), StringComparer.Ordinal).ToHashSet(StringComparer.Ordinal);
        }

        private List<ComparisonItem> Listed(
            string path,
            string owner,
            Func<JsonObject, string> type,
            Func<DocumentNames, JsonObject, string>? name = null,
            Action<JsonObject, JsonObject, List<ValueChange>>? more = null,
            string? except = null,
            string? orderOf = null)
        {
            name ??= (_, item) => Json.Name(item);
            JsonObject[] older = [.. Json.Items(At(before, path))];
            JsonObject[] newer = [.. Json.Items(At(after, path))];
            string? letter = path switch { "nodes" => "C", "edges" => "L", "design.applications" => "A", "design.decisions" => "D", "design.delivery.services" => "S", _ => null };
            string? Reference(JsonObject[] list, JsonObject item) => letter is null ? null : FormattableString.Invariant($"{letter}{Array.IndexOf(list, item) + 1}");
            Matched matched = Matched.By("id", older, newer);
            var items = new List<ComparisonItem>();
            foreach ((JsonObject? was, JsonObject now) in matched.Current)
            {
                var values = new List<ValueChange>();
                if (was is not null)
                {
                    _values.Object(owner, was, now, string.Empty, values, except is null ? [] : [except]);
                    more?.Invoke(was, now, values);
                }

                if (was is null || values.Count > 0)
                {
                    items.Add(new ComparisonItem { Change = was is null ? ChangeKind.Added : ChangeKind.Changed, Type = type(now), Name = name(_after, now), Values = values, Reference = Reference(newer, now) });
                }
            }

            items.AddRange(matched.Removed.Select(gone => new ComparisonItem { Change = ChangeKind.Removed, Type = type(gone), Name = name(_before, gone), Values = [], Reference = path == "design.delivery.services" && !UsesCloudDesign(before) ? null : Reference(older, gone) }));
            if (!matched.SameOrder && orderOf is null)
            {
                _values.CountReordered();
            }
            else if (!matched.SameOrder)
            {
                items.AddRange(Item("Order", ComparisonLabels.Humanize(orderOf), [new ValueChange
                {
                    Label = "Order",
                    Change = ChangeKind.Changed,
                    Before = string.Join(", ", matched.OldOrder.Select(i => name(_before, i))),
                    After = string.Join(", ", matched.CurrentOrder.Select(i => name(_after, i))),
                }]));
            }

            return items;
        }
    }
}
