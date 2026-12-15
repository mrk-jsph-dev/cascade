namespace Cascade.Model;

/// <summary>Relational database.</summary>
public sealed record DatabaseNode : Node
{
    /// <summary>Generated and simulated settings.</summary>
    public required DatabaseSpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required DatabaseSim Sim { get; init; }
}
