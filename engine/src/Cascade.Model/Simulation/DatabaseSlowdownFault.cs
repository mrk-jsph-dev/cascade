namespace Cascade.Model;

/// <summary>Database read and write latency multiplied by a factor.</summary>
public sealed record DatabaseSlowdownFault : Fault
{
    /// <summary>Affected database.</summary>
    public required string NodeId { get; init; }

    /// <summary>Start of the fault window.</summary>
    public required int StartMs { get; init; }

    /// <summary>Length of the fault window.</summary>
    public required int DurationMs { get; init; }

    /// <summary>Latency multiplier.</summary>
    public required double Factor { get; init; }
}
