namespace Cascade.Model;

/// <summary>API gateway; its routes are derived from its outgoing http edges.</summary>
public sealed record GatewayNode : Node
{
    /// <summary>Generated and simulated settings.</summary>
    public required GatewaySpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required LatencySim Sim { get; init; }
}
