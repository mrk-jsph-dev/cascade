namespace Cascade.Generation.Ir;

/// <summary>One operation step. <see cref="Kind"/> selects which other members are set.</summary>
internal sealed record StepIr
{
    /// <summary>call, publish, read, write, cache-get or cache-set.</summary>
    public required string Kind { get; init; }

    /// <summary>Data source variable for read/write steps.</summary>
    public string? Source { get; init; }

    /// <summary>Client for call steps.</summary>
    public HttpClientIr? Client { get; init; }

    /// <summary>Called operation for calls to a service; null for external APIs.</summary>
    public ClientOperationIr? Called { get; init; }

    /// <summary>Publish target for publish steps.</summary>
    public PublishTargetIr? Publish { get; init; }

    /// <summary>Message contract for publish steps.</summary>
    public string? Contract { get; init; }

    /// <summary>Whether a publish step goes through the outbox of <see cref="Source"/>.</summary>
    public bool Outbox { get; init; }

    /// <summary>Cache for cache steps.</summary>
    public CacheUseIr? Cache { get; init; }

    /// <summary>Whether pending writes must be committed before this step runs (direct publishes).</summary>
    public bool FlushBefore { get; init; }

    /// <summary>Whether a cache-get returns the cached response directly (GET operations with a response body).</summary>
    public bool ReturnsCached { get; init; }
}
