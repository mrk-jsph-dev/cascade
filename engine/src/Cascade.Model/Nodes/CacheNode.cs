namespace Cascade.Model;

/// <summary>In-memory cache.</summary>
public sealed record CacheNode : Node
{
    /// <summary>Generated and simulated settings.</summary>
    public required CacheSpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required CacheSim Sim { get; init; }
}
