using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Cascade.Catalog;
using Cascade.Planning.Labels;
using Cascade.Planning.Package;

namespace Cascade.Planning.Comparison;

/// <summary>Writes the values of one document as short plain texts, with its names instead of ids.</summary>
internal sealed class ValueText(DocumentNames names)
{
    /// <summary>Objects that read better as one phrase than as separate values.</summary>
    public static bool IsPhrase(string owner, string property) => (owner, property) switch
    {
        ("edges", "source" or "target") => true,
        ("traffic", "pattern") => true,
        ("faults" or "qualityRequirements", "target") => true,
        (_, "scaling" or "latency" or "processingTime" or "deliveryLatency" or "readLatency" or "writeLatency" or "networkLatency") => true,
        _ => false,
    };

    /// <summary>The text of a single value or phrase; null when it is absent.</summary>
    public string? Of(string owner, string property, JsonNode? value) => value switch
    {
        null => null,
        JsonObject o => Phrase(owner, property, o),
        JsonValue v => Scalar(owner, property, v),
        _ => value.ToJsonString(),
    };

    /// <summary>A list entry that is not a part of its own, as one line.</summary>
    public string Entry(string property, JsonNode? entry) => (property, entry) switch
    {
        ("nodeIds", JsonValue) => names.Of("node", entry.ToString()),
        ("dependsOn", JsonValue) => names.Of("stage", entry.ToString()),
        ("triggers", JsonObject trigger) => ComparisonLabels.Token("triggers", "kind", Json.Text(trigger, "kind") ?? string.Empty)
            + (string.Join(", ", Json.Strings(trigger["branches"]).Concat(Json.Strings(trigger["tags"])).Append(Json.Text(trigger, "schedule")).OfType<string>()) is { Length: > 0 } limit ? $": {limit}" : string.Empty),
        ("runsOn", JsonValue) => ComparisonLabels.Token("stages", "runsOn", entry.ToString()),
        ("relatedIds", JsonValue) => names.Related(entry.ToString()),
        ("steps", JsonObject step) => Step(step),
        ("environments", JsonObject own) => string.Join(", ", ((string?[])[
            $"{names.Of("environment", Json.Text(own, "environmentId"))}: {(own["used"]?.GetValueKind() == JsonValueKind.False ? "not used" : "used")}",
            Json.Text(own, "size"),
            own["scaling"] is JsonObject scaling ? $"{Phrase("environments", "scaling", scaling)} copies" : null]).OfType<string>()),
        ("fields", JsonObject field) => Field(field),
        ("options", JsonObject option) => $"{Json.Text(option, "category")}: {Json.Text(option, "option")}",
        ("packageVersions", JsonObject pin) => $"{Json.Text(pin, "packageId")} {Json.Text(pin, "version")}",
        ("mapping", JsonObject service) => $"{names.Of("node", Json.Text(service, "nodeId"))}: {Mapping(Json.Text(service, "mappingId"))}",
        ("overrides", JsonObject own) => string.Join("; ", [
            names.Of("node", Json.Text(own, "nodeId")),
            .. Json.Items(own["options"]).Select(o => Entry("options", o)),
            .. Json.Items(own["packageVersions"]).Select(p => Entry("packageVersions", p))]),
        _ => entry?.ToString() ?? string.Empty,
    };

    /// <summary>A recorded choice with the name the catalog gives it.</summary>
    public static string Choice(JsonObject technology)
    {
        string choice = Json.Text(technology, "choice") ?? string.Empty;
        string? capability = Json.Text(technology, "capability");
        return Enum.TryParse(capability?.Replace("-", string.Empty, StringComparison.Ordinal), ignoreCase: true, out CapabilityGroup group)
            ? TechnologyChoiceText.Find(group, choice)?.Label ?? choice
            : choice;
    }

    /// <summary>How settled a decision is and where its value came from.</summary>
    public static string Decision(JsonNode? decision)
    {
        string status = ComparisonLabels.Token("decision", "status", Json.Text(decision, "status") ?? string.Empty);
        return Json.Text(decision, "source") is { } source ? $"{status} ({ComparisonLabels.Token("decision", "source", source)})" : status;
    }

    /// <summary>How an operation is started.</summary>
    public string Trigger(JsonNode? trigger) => Json.Text(trigger, "type") == "http"
        ? $"{Json.Text(trigger, "method")} {Json.Text(trigger, "path")}"
        : $"on a message from {names.Of("edge", Json.Text(trigger, "edgeId"))}";

    private string? Phrase(string owner, string property, JsonObject o)
    {
        switch (owner, property)
        {
            case ("edges", _):
                return names.Endpoint(o);
            case ("faults", "target"):
                return Json.Text(o, "nodeId") is { } node ? names.Of("node", node) : names.Of("edge", Json.Text(o, "edgeId"));
            case ("qualityRequirements", "target"):
                string comparator = Json.Text(o, "comparator") switch { "at-most" => "≤", "at-least" => "≥", _ => "=" };
                return $"{Json.Text(o, "metric")} {comparator} {Number(o["value"])} {Json.Text(o, "unit")}";
            case (_, "scaling"):
                return $"{Number(o["minReplicas"])} to {Number(o["maxReplicas"])}";
        }

        return Json.Text(o, "type") switch
        {
            "fixed" => Micros(o["valueUs"]),
            "uniform" => $"{Micros(o["minUs"])} to {Micros(o["maxUs"])}",
            "lognormal" => $"p50 {Micros(o["p50Us"])}, p99 {Micros(o["p99Us"])}",
            "constant" => $"constant, {Number(o["rps"])} requests/s",
            "ramp" => $"ramp, {Number(o["fromRps"])} to {Number(o["toRps"])} requests/s",
            "step" => $"step, {Number(o["fromRps"])} to {Number(o["toRps"])} requests/s at {Millis(o["atMs"])}",
            "burst" => $"bursts, {Number(o["baseRps"])} requests/s with {Number(o["burstRps"])} requests/s for {Millis(o["burstMs"])} every {Millis(o["periodMs"])}",
            "poisson" => $"random (Poisson), {Number(o["meanRps"])} requests/s on average",
            _ => o.ToJsonString(),
        };
    }

    private string Scalar(string owner, string property, JsonValue value)
    {
        switch (value.GetValueKind())
        {
            case JsonValueKind.True:
                return "Yes";
            case JsonValueKind.False:
                return "No";
            case JsonValueKind.Number:
                return property switch
                {
                    _ when property.EndsWith("Ms", StringComparison.Ordinal) => Millis(value),
                    _ when property.EndsWith("Us", StringComparison.Ordinal) => Micros(value),
                    _ when property.EndsWith("robability", StringComparison.Ordinal) || property == "failureRatio" => Percent(value),
                    _ => Number(value),
                };
        }

        string text = value.ToString();
        return property switch
        {
            "nodeId" or "sourceNodeId" => names.Of("node", text),
            "edgeId" => names.Of("edge", text),
            "groupId" => names.Of("group", text),
            "linkPageId" => names.Of("page", text),
            "operationId" => names.Of("operation", text),
            "requestContractId" or "responseContractId" or "contractId" => names.Of("contract", text),
            "from" or "to" => names.Of("service", text),
            "environmentId" => names.Of("environment", text),
            "fromModuleId" or "toModuleId" => names.Of("module", text),
            "activeScenarioId" => names.Of("scenario", text),
            "mappingId" => Mapping(text),
            _ when IsFreeText(property) => text,
            _ => ComparisonLabels.Token(owner, property, text),
        };
    }

    private static bool IsFreeText(string property) => property is
        "name" or "slug" or "description" or "label" or "path" or "baseUrlEnvVar" or "intent" or "text" or "summary"
        or "responsibility" or "purpose" or "requirement" or "title" or "statement" or "rationale" or "command" or "region"
        or "catalogVersion" or "choice" or "customService" or "customPlatform" or "notes" or "size";

    // The id is a catalog key, not a model id, so an entry that has left the catalog is shown as stored.
    private static string Mapping(string? id) =>
        CloudDesign.Entry(id)?.Label ?? CatalogSet.Embedded.Providers.Targets.SelectMany(t => t.Mappings).FirstOrDefault(m => m.MappingId == id)?.Label ?? id ?? string.Empty;

    private string Step(JsonObject step)
    {
        string to = names.Of("edge", Json.Text(step, "edgeId"));
        return Json.Text(step, "type") switch
        {
            "call" when Json.Text(step, "operationId") is { } operation => $"Call {to}: {names.Of("operation", operation)}",
            "call" => $"Call {to}",
            "publish" => $"Publish {names.Of("contract", Json.Text(step, "contractId"))} {to}, {(Json.Text(step, "delivery") == "direct" ? "directly" : "through a transactional outbox")}",
            "query" => $"{(Json.Text(step, "mode") == "read" ? "Read" : "Write")} {to}",
            "cacheGet" => $"Read cache {to}",
            "cacheSet" => $"Write cache {to}",
            _ => step.ToJsonString(),
        };
    }

    private string Field(JsonObject field)
    {
        string type = Json.Text(field, "refContractId") is { } contract ? names.Of("contract", contract) : Json.Text(field, "type") ?? string.Empty;
        string list = field["list"]?.GetValueKind() == JsonValueKind.True ? "list of " : string.Empty;
        string need = field["required"]?.GetValueKind() == JsonValueKind.True ? "required" : "optional";
        return $"{Json.Name(field)}: {list}{type}, {need}";
    }

    private static string Number(JsonNode? value) =>
        value is null ? string.Empty : value.GetValue<double>().ToString("R", CultureInfo.InvariantCulture);

    private static string Percent(JsonNode value) =>
        ((decimal)value.GetValue<double>() * 100m).ToString("0.############", CultureInfo.InvariantCulture) + " %";

    private static string Micros(JsonNode? value) =>
        value is null ? string.Empty : (value.GetValue<double>() / 1000d).ToString("R", CultureInfo.InvariantCulture) + " ms";

    private static string Millis(JsonNode? value)
    {
        if (value is null)
        {
            return string.Empty;
        }

        double ms = value.GetValue<double>();
        return ms >= 1000 && ms % 1000 == 0
            ? (ms / 1000).ToString("R", CultureInfo.InvariantCulture) + " s"
            : ms.ToString("R", CultureInfo.InvariantCulture) + " ms";
    }
}
