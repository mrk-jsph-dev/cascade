using System.Text.Json.Serialization;
using Cascade.Planning.Comparison;
using Cascade.Planning.Package;
using Cascade.Planning.Readiness;

namespace Cascade.Planning;

/// <summary>Source-generated JSON metadata for planning results (camel-case, string enums, nulls omitted).</summary>
[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    UseStringEnumConverter = true)]
[JsonSerializable(typeof(ReadinessAssessment))]
[JsonSerializable(typeof(PackageReadiness))]
[JsonSerializable(typeof(PlanPreview))]
[JsonSerializable(typeof(DesignComparison))]
public sealed partial class PlanningJsonContext : JsonSerializerContext;
