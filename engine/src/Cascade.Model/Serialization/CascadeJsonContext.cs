using System.Text.Json.Serialization;

namespace Cascade.Model.Serialization;

/// <summary>
/// Source-generated serialization metadata for the document model, so (de)serialization needs no
/// reflection and survives trimming in the WebAssembly build.
/// </summary>
/// <remarks>
/// Reading is strict to match the JSON Schema: unknown properties, missing required properties and
/// nulls in non-nullable properties are errors. Discriminators may appear anywhere in an object,
/// because documents written by other tools need not put them first.
/// </remarks>
[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    WriteIndented = true,
    IndentSize = 2,
    NewLine = "\n",
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    AllowOutOfOrderMetadataProperties = true,
    UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    RespectNullableAnnotations = true,
    RespectRequiredConstructorParameters = true,
    NumberHandling = JsonNumberHandling.Strict)]
[JsonSerializable(typeof(CascadeDocument))]
internal sealed partial class CascadeJsonContext : JsonSerializerContext;
