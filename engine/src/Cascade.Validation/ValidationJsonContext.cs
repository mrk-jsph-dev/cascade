using System.Text.Json.Serialization;

namespace Cascade.Validation;

/// <summary>Source-generated JSON metadata for validation reports (camel-case, string enums).</summary>
[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    UseStringEnumConverter = true)]
[JsonSerializable(typeof(ValidationReport))]
[JsonSerializable(typeof(IReadOnlyList<RuleDescriptor>))]
public sealed partial class ValidationJsonContext : JsonSerializerContext;
