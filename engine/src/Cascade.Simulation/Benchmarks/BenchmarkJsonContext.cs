using System.Text.Json.Serialization;

namespace Cascade.Simulation.Benchmarks;

/// <summary>
/// Compile-time generated System.Text.Json metadata for the benchmark contracts. Source
/// generation emits the (de)serialization code at build time, so no reflection runs at runtime
/// and the trimmer can safely remove unused members in the WebAssembly build.
/// </summary>
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(PipelineBenchmarkScenario))]
[JsonSerializable(typeof(BenchmarkRunSummary))]
[JsonSerializable(typeof(SliceResult))]
public sealed partial class BenchmarkJsonContext : JsonSerializerContext;
