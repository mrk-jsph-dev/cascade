using System.Text.Json.Serialization;

namespace Cascade.Wasm;

/// <summary>Source-generated JSON metadata for the host's own messages (camel-case, string enums).</summary>
[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    UseStringEnumConverter = true)]
[JsonSerializable(typeof(SliceResult))]
[JsonSerializable(typeof(CatalogBundle))]
public sealed partial class HostJsonContext : JsonSerializerContext;
