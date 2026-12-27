using System.Text.Json.Nodes;
using Cascade.Planning.Labels;

namespace Cascade.Planning.Comparison;

/// <summary>
/// The designer's names for the parts of one document, looked up by the property that refers to them.
/// Ids are unique within a list, not across lists, so each kind of part has its own table.
/// </summary>
internal sealed class DocumentNames
{
    private readonly Dictionary<string, Dictionary<string, string>> _tables = new(StringComparer.Ordinal);

    public DocumentNames(JsonObject document)
    {
        JsonNode? design = document["design"];
        Add("node", Json.Items(document["nodes"]), Json.Name);
        Add("group", Json.Items(document["groups"]), Json.Name);
        Add("contract", Json.Items(document["contracts"]), Json.Name);
        Add("page", Json.Items(document["pages"]), Json.Name);
        Add("scenario", Json.Items(document["simulation"]?["scenarios"]), Json.Name);
        Add("application", Json.Items(design?["applications"]), Json.Name);
        Add("environment", Json.Items(design?["delivery"]?["environments"]), Json.Name);
        Add("service", Json.Items(design?["delivery"]?["services"]), ServiceName);
        Add("cloudConnection", Json.Items(design?["delivery"]?["connections"]), c => $"{Of("service", Json.Text(c, "from"))} → {Of("service", Json.Text(c, "to"))}");
        Add("stage", Json.Items(design?["delivery"]?["pipeline"]?["stages"]), Json.Name);
        Add("operation", Json.Items(document["nodes"]).SelectMany(n => Json.Items(n["spec"]?["operations"])), Json.Name);
        Add("channel", Json.Items(document["nodes"]).SelectMany(n => Json.Items(n["spec"]?["channels"])), Json.Name);
        Add("module", Json.Items(design?["applications"]).SelectMany(a => Json.Items(a["modules"])), Json.Name);
        Add("edge", Json.Items(document["edges"]), EdgeName);
        Add("decision", Json.Items(design?["decisions"]), d => Json.Text(d, "title") ?? string.Empty);
        Add("requirement", Json.Items(design?["qualityRequirements"]), d => Json.Text(d, "requirement") ?? string.Empty);
        Add("pattern", Json.Items(design?["patterns"]), p => $"{ComparisonLabels.Pattern(Json.Text(p, "pattern"))} for {Scope(p["scope"])}");
        Add("technology", Json.Items(design?["technologies"]), t => $"{ComparisonLabels.Capability(Json.Text(t, "capability"))} for {Scope(t["scope"])}");
        Add("note", Json.Items(design?["constraints"]).Concat(Json.Items(design?["assumptions"])), n => Json.Text(n, "statement") ?? string.Empty);
    }

    /// <summary>The name of the part of kind <paramref name="table"/> with this id.</summary>
    public string Of(string table, string? id) =>
        id is not null && _tables[table].TryGetValue(id, out string? name) ? name : "an item that is no longer in the design";

    /// <summary>The name of any part a decision can be linked to.</summary>
    public string Related(string? id)
    {
        foreach (string table in (string[])["node", "edge", "application", "requirement", "pattern", "technology", "decision", "note", "module"])
        {
            if (id is not null && _tables[table].TryGetValue(id, out string? name))
            {
                return name;
            }
        }

        return Of("node", id);
    }

    /// <summary>An endpoint: the component and, for a broker, its queue or topic.</summary>
    public string Endpoint(JsonNode? endpoint)
    {
        string node = Of("node", Json.Text(endpoint, "nodeId"));
        return Json.Text(endpoint, "channelId") is { } channel ? $"{node} ({Of("channel", channel)})" : node;
    }

    private string ServiceName(JsonObject service) => CloudDesign.Name(
        Json.Text(service, "name"), [.. Json.Strings(service["nodeIds"]).Select(id => Of("node", id))], Json.Text(service, "customService"), Json.Text(service, "mappingId"));

    private string EdgeName(JsonObject edge) =>
        $"{Of("node", Json.Text(edge["source"], "nodeId"))} → {Of("node", Json.Text(edge["target"], "nodeId"))}";

    private string Scope(JsonNode? scope) => Json.Text(scope, "level") switch
    {
        "component" => Of("node", Json.Text(scope, "targetId")),
        "connection" => Of("edge", Json.Text(scope, "targetId")),
        "application" => Of("application", Json.Text(scope, "targetId")),
        _ => "the whole system",
    };

    private void Add(string table, IEnumerable<JsonObject> items, Func<JsonObject, string> name)
    {
        var names = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (JsonObject item in items)
        {
            names[Json.Text(item, "id") ?? string.Empty] = name(item);
        }

        _tables[table] = names;
    }
}
