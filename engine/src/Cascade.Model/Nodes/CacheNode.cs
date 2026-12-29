namespace Cascade.Model;

/// <summary>In-memory cache.</summary>
public sealed record CacheNode : Node
{
    /// <summary>Settings.</summary>
    public required CacheSpec Spec { get; init; }

    /// <summary>Parameters of the former simulation, kept from older documents.</summary>
    public CacheSim? Sim { get; init; }
}
