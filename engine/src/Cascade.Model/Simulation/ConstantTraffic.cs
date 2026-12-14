namespace Cascade.Model;

/// <summary>Evenly spaced arrivals.</summary>
public sealed record ConstantTraffic : TrafficPattern
{
    /// <summary>Arrival rate.</summary>
    public required double Rps { get; init; }
}
