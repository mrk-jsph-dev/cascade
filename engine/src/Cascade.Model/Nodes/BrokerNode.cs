namespace Cascade.Model;

/// <summary>Provider-neutral message broker.</summary>
public sealed record BrokerNode : Node
{
    /// <summary>Generated and simulated settings.</summary>
    public required BrokerSpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required BrokerSim Sim { get; init; }
}
