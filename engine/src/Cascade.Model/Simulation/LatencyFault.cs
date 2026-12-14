namespace Cascade.Model;

/// <summary>Extra latency on a node or edge.</summary>
public sealed record LatencyFault : Fault
{
    /// <summary>Affected node or edge.</summary>
    public required FaultTarget Target { get; init; }

    /// <summary>Start of the fault window.</summary>
    public required int StartMs { get; init; }

    /// <summary>Length of the fault window.</summary>
    public required int DurationMs { get; init; }

    /// <summary>Added latency in microseconds.</summary>
    public required long AddedUs { get; init; }
}
