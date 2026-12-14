namespace Cascade.Model;

/// <summary>Exponentially distributed inter-arrival times.</summary>
public sealed record PoissonTraffic : TrafficPattern
{
    /// <summary>Mean arrival rate.</summary>
    public required double MeanRps { get; init; }
}
