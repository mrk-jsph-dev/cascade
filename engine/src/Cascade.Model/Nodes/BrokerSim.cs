namespace Cascade.Model;

/// <summary>Former simulation parameters, kept from older documents, of a broker.</summary>
public sealed record BrokerSim
{
    /// <summary>Time from publish to delivery.</summary>
    public required Distribution DeliveryLatency { get; init; }
}
