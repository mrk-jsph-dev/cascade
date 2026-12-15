using Cascade.Model;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

/// <summary>Run-time state of one connection.</summary>
internal sealed class EdgeState
{
    public required int Index { get; init; }

    public required Edge Model { get; init; }

    public required int Source { get; init; }

    public required int Target { get; init; }

    /// <summary>Channel index on the broker for publish and consume connections, else -1.</summary>
    public required int Channel { get; init; }

    public required Pcg32 Random { get; init; }

    public required SampledDistribution Network { get; init; }

    public required double DropProbability { get; init; }

    public int? TimeoutMs { get; init; }

    public CircuitBreaker? Breaker { get; set; }

    public ConnectionPool? Pool { get; set; }

    public EdgeMetrics Metrics { get; } = new();

    public List<int> ActiveFaults { get; } = [];

    public int PartitionCount { get; set; }

    public long AddedLatencyMicros { get; set; }

    public double ErrorOverride { get; set; } = -1;

    /// <summary>One-way network delay, including any latency fault on the connection.</summary>
    public long SampleDelay() => Network.Sample(Random) + AddedLatencyMicros;
}
