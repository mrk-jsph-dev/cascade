using System.Text.Json.Serialization;
using Cascade.Generation.Compatibility;

namespace Cascade.Generation.Pipeline;

/// <summary>Source-generated JSON metadata for generation output (camel-case, string enums).</summary>
[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    UseStringEnumConverter = true,
    WriteIndented = true,
    IndentSize = 2,
    NewLine = "\n")]
[JsonSerializable(typeof(GenerationManifest))]
[JsonSerializable(typeof(GenerationPreview))]
[JsonSerializable(typeof(CompatibilityReport))]
[JsonSerializable(typeof(RuleSet))]
public sealed partial class GenerationJsonContext : JsonSerializerContext;
