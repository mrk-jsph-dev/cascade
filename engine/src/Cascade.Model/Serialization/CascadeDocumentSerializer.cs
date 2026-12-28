using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.Json.Serialization.Metadata;

namespace Cascade.Model.Serialization;

/// <summary>
/// Reads and writes Cascade documents. Output is byte-identical to the web app's serialization
/// (JSON.stringify with two-space indentation and a final newline) for any document whose
/// properties appear in schema order.
/// </summary>
/// <remarks>
/// The engine accepts only the current schema version; older documents are migrated by the web app
/// before they reach it. Input is expected to have passed JSON Schema validation, but reading is
/// strict on its own: unknown or missing properties, nulls, unknown discriminators, numeric enum
/// values and malformed step actions are all rejected.
/// </remarks>
public static class CascadeDocumentSerializer
{
    /// <summary>Value of the document's format field.</summary>
    public const string Format = "cascade.architecture";

    /// <summary>The only schema version this engine reads.</summary>
    public const int CurrentSchemaVersion = 7;

    private static readonly JsonTypeInfo<CascadeDocument> TypeInfo = CreateTypeInfo();

    /// <summary>Parses a document from UTF-8 JSON.</summary>
    /// <exception cref="DocumentFormatException">The input is not a valid current-version document.</exception>
    public static CascadeDocument Deserialize(ReadOnlySpan<byte> utf8Json)
    {
        CascadeDocument? document;
        try
        {
            var reader = new Utf8JsonReader(utf8Json);
            using (JsonDocument header = JsonDocument.ParseValue(ref reader))
            {
                CheckHeader(header.RootElement);
            }

            document = JsonSerializer.Deserialize(utf8Json, TypeInfo);
        }
        catch (JsonException exception)
        {
            throw new DocumentFormatException($"Invalid Cascade document: {exception.Message}", exception);
        }

        return Check(document);
    }

    /// <summary>Parses a document from JSON text.</summary>
    /// <exception cref="DocumentFormatException">The input is not a valid current-version document.</exception>
    public static CascadeDocument Deserialize(string json)
    {
        ArgumentNullException.ThrowIfNull(json);
        CascadeDocument? document;
        try
        {
            using (JsonDocument header = JsonDocument.Parse(json))
            {
                CheckHeader(header.RootElement);
            }

            document = JsonSerializer.Deserialize(json, TypeInfo);
        }
        catch (JsonException exception)
        {
            throw new DocumentFormatException($"Invalid Cascade document: {exception.Message}", exception);
        }

        return Check(document);
    }

    /// <summary>Serializes a document with two-space indentation and a final newline.</summary>
    public static string Serialize(CascadeDocument document)
    {
        ArgumentNullException.ThrowIfNull(document);
        return EcmaScriptEscaping.Normalize(JsonSerializer.Serialize(document, TypeInfo)) + "\n";
    }

    // Format and version are checked before the typed read, so a document of another version is
    // reported as such rather than as whichever property its shape first disagrees on.
    private static void CheckHeader(JsonElement root)
    {
        if (root.ValueKind != JsonValueKind.Object
            || !root.TryGetProperty("format", out JsonElement format)
            || format.ValueKind != JsonValueKind.String
            || format.GetString() != Format)
        {
            throw new DocumentFormatException($"Invalid Cascade document: format must be \"{Format}\".");
        }

        if (!root.TryGetProperty("schemaVersion", out JsonElement version)
            || !version.TryGetInt32(out int schemaVersion)
            || schemaVersion != CurrentSchemaVersion)
        {
            throw new DocumentFormatException(
                $"Unsupported schema version {(version.ValueKind == JsonValueKind.Undefined ? "(missing)" : version.GetRawText())}; the engine reads version {CurrentSchemaVersion}. Open the document in the app to migrate it.");
        }
    }

    private static CascadeDocument Check(CascadeDocument? document)
    {
        // The header check guarantees format and version; a JSON null can still get here.
        if (document is null)
        {
            throw new DocumentFormatException("Invalid Cascade document: the JSON value is null.");
        }

        // A step's action is an open set, so no enum converter guards it, and it is written to generated files.
        if (document.Design.Delivery.Pipeline.Stages.Any(s => s.Steps.Any(t => !PipelineAction.IsWellFormed(t.Action))))
        {
            throw new DocumentFormatException("Invalid Cascade document: a pipeline step's action is not a practice id.");
        }

        return document;
    }

    private static JsonTypeInfo<CascadeDocument> CreateTypeInfo()
    {
        var options = new JsonSerializerOptions(CascadeJsonContext.Default.Options)
        {
            // Escapes only what JSON requires plus HTML-insensitive characters; EcmaScriptEscaping
            // then rewrites the remaining differences from JSON.stringify.
            Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        };
        options.Converters.Add(new EcmaScriptNumberConverter());

        // Strict enum converters: the default accepts integers as enum values, the schema does not.
        options.Converters.Add(new JsonStringEnumConverter<ArchitectureStyle>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<ApprovalPolicy>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<DeliveryTarget>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<EnvironmentKind>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<IngressExposure>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<PipelineTriggerKind>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<PipelinePlatform>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<PipelineTool>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<StageCondition>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<PipelineStageKind>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<BrokerDelivery>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<BrokerOrdering>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<CacheFamily>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<ChannelOverflow>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<ChannelType>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<ConsumerIdempotency>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<ContractKind>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<DatabaseFamily>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<DeploymentEnvironment>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<DeploymentTarget>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<Ecosystem>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<FieldType>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<HttpVerb>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<InfrastructureLanguage>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<PipelineKind>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<PublishDelivery>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<QueryMode>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<RetryBackoff>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<ApplicationOrganization>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<CapabilityGroup>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<DecisionSource>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<DecisionStatus>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<DecisionStrength>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<DependencyRuleKind>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<DesignDecisionStatus>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<EngineeringPattern>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<QualityDimension>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<ScopeLevel>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<TargetComparator>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<PageKind>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<AnnotationShape>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<ArrowTargetKind>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<FontFamily>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<TextAlign>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<StrokeStyle>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<StrokeWidth>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<Arrowheads>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<FillColor>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<ColorToken>(namingPolicy: null, allowIntegerValues: false));
        options.Converters.Add(new JsonStringEnumConverter<CustomIcon>(namingPolicy: null, allowIntegerValues: false));
        options.MakeReadOnly();
        return (JsonTypeInfo<CascadeDocument>)options.GetTypeInfo(typeof(CascadeDocument));
    }
}
