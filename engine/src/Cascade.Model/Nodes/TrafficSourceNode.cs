namespace Cascade.Model;

/// <summary>Generates simulated load; never generated as code.</summary>
public sealed record TrafficSourceNode : Node
{
    /// <summary>Generated and simulated settings.</summary>
    public required TrafficSourceSpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required EmptySim Sim { get; init; }
}
