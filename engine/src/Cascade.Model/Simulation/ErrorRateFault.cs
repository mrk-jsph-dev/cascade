namespace Cascade.Model;

/// <summary>Extra failures on a node or edge.</summary>
public sealed record ErrorRateFault : Fault
{
    /// <summary>Affected node or edge.</summary>
    public required FaultTarget Target { get; init; }

    /// <summary>Start of the fault window.</summary>
    public required int StartMs { get; init; }

    /// <summary>Length of the fault window.</summary>
    public required int DurationMs { get; init; }

    /// <summary>Failure probability while active, in [0, 1].</summary>
    public required double Probability { get; init; }
}
