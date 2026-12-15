namespace Cascade.Model;

/// <summary>Token-bucket rate limit.</summary>
public sealed record RateLimit
{
    /// <summary>Sustained requests per second.</summary>
    public required int PermitsPerSecond { get; init; }

    /// <summary>Extra requests allowed in a burst.</summary>
    public required int Burst { get; init; }
}
