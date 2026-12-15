using System.Text.Json.Serialization;

namespace Cascade.Wasm;

/// <summary>Source-generated JSON metadata for the host's own messages (camel-case).</summary>
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(SliceResult))]
public sealed partial class HostJsonContext : JsonSerializerContext;
