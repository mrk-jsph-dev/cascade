namespace Cascade.Model;

/// <summary>Former simulation parameters, kept from older documents, of a cache.</summary>
public sealed record CacheSim
{
    /// <summary>Latency of cache operations.</summary>
    public required Distribution Latency { get; init; }

    /// <summary>Probability that a lookup hits, in [0, 1].</summary>
    public required double HitProbability { get; init; }
}
