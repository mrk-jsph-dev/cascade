namespace Cascade.Model;

/// <summary>Settings of a cache.</summary>
public sealed record CacheSpec
{
    /// <summary>Protocol family.</summary>
    public required CacheFamily Family { get; init; }

    /// <summary>Time to live of cached entries, in milliseconds.</summary>
    public required int TtlMs { get; init; }
}
