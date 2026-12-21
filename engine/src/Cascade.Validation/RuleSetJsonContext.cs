using System.Text.Json.Serialization;

namespace Cascade.Validation;

/// <summary>
/// Source-generated JSON metadata for the checked-in rule reference: indented camel case with LF
/// line endings, so the file diffs the same on every platform.
/// </summary>
[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    UseStringEnumConverter = true,
    WriteIndented = true,
    IndentSize = 2,
    NewLine = "\n")]
[JsonSerializable(typeof(RuleSet))]
public sealed partial class RuleSetJsonContext : JsonSerializerContext;
