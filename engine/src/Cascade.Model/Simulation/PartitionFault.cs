namespace Cascade.Model;

/// <summary>Everything sent over an edge is lost.</summary>
public sealed record PartitionFault : Fault
{
    /// <summary>Partitioned edge.</summary>
    public required string EdgeId { get; init; }

    /// <summary>Start of the fault window.</summary>
    public required int StartMs { get; init; }

    /// <summary>Length of the fault window.</summary>
    public required int DurationMs { get; init; }
}
