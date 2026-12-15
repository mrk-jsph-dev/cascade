namespace Cascade.Model;

/// <summary>Extra delivery latency on a broker.</summary>
public sealed record BrokerDelayFault : Fault
{
    /// <summary>Affected broker.</summary>
    public required string NodeId { get; init; }

    /// <summary>Start of the fault window.</summary>
    public required int StartMs { get; init; }

    /// <summary>Length of the fault window.</summary>
    public required int DurationMs { get; init; }

    /// <summary>Added latency in microseconds.</summary>
    public required long AddedUs { get; init; }
}
