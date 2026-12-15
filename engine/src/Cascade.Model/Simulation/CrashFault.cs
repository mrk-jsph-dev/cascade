namespace Cascade.Model;

/// <summary>Every replica of a node stops.</summary>
public sealed record CrashFault : Fault
{
    /// <summary>Crashed node.</summary>
    public required string NodeId { get; init; }

    /// <summary>Start of the fault window.</summary>
    public required int StartMs { get; init; }

    /// <summary>Length of the fault window.</summary>
    public required int DurationMs { get; init; }
}
