namespace Cascade.Model;

/// <summary>Simulation parameters of a broker.</summary>
public sealed record BrokerSim
{
    /// <summary>Time from publish to delivery.</summary>
    public required Distribution DeliveryLatency { get; init; }
}
