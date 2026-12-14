namespace Cascade.Model;

/// <summary>Business service with HTTP or message-triggered operations.</summary>
public sealed record ServiceNode : Node
{
    /// <summary>Generated and simulated settings.</summary>
    public required ServiceSpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required ProcessingSim Sim { get; init; }
}
