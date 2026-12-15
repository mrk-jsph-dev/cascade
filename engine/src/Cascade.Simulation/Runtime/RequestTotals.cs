namespace Cascade.Simulation.Runtime;

/// <summary>Client requests sent by traffic sources and their end-to-end outcomes.</summary>
public sealed record RequestTotals
{
    /// <summary>Requests sent.</summary>
    public required long Sent { get; init; }

    /// <summary>Requests answered successfully.</summary>
    public required long Succeeded { get; init; }

    /// <summary>Requests answered with a failure or timed out.</summary>
    public required long Failed { get; init; }

    /// <summary>Failed requests by <see cref="Kernel.FailureReason"/> value, in ascending reason order.</summary>
    public required IReadOnlyList<FailureCount> FailuresByReason { get; init; }

    /// <summary>Median latency of successful requests, µs.</summary>
    public required long P50Micros { get; init; }

    /// <summary>95th-percentile latency of successful requests, µs.</summary>
    public required long P95Micros { get; init; }

    /// <summary>99th-percentile latency of successful requests, µs.</summary>
    public required long P99Micros { get; init; }

    /// <summary>Highest latency of a successful request, µs.</summary>
    public required long MaxMicros { get; init; }
}
