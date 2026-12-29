namespace Cascade.Model;

/// <summary>API gateway; its routes are derived from its outgoing http edges.</summary>
public sealed record GatewayNode : Node
{
    /// <summary>Settings.</summary>
    public required GatewaySpec Spec { get; init; }

    /// <summary>Parameters of the former simulation, kept from older documents.</summary>
    public LatencySim? Sim { get; init; }
}
