namespace Cascade.Model;

/// <summary>Third-party HTTP API outside the generated system.</summary>
public sealed record ExternalNode : Node
{
    /// <summary>Generated and simulated settings.</summary>
    public required ExternalSpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required ExternalSim Sim { get; init; }
}
