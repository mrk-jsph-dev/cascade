using System.Text.Json.Serialization;

namespace Cascade.Simulation.Runtime;

/// <summary>Source-generated JSON metadata for simulation contracts (camel-case).</summary>
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(SimulationSummary))]
[JsonSerializable(typeof(SimulationOptions))]
public sealed partial class SimulationJsonContext : JsonSerializerContext;
