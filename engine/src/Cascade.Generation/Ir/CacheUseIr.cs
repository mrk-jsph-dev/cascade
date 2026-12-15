namespace Cascade.Generation.Ir;

/// <summary>A project's connection to a cache node.</summary>
internal sealed record CacheUseIr
{
    public required CacheIr Cache { get; init; }

    /// <summary>Key prefix that separates the project's entries, for example order-service:.</summary>
    public required string KeyPrefix { get; init; }
}
