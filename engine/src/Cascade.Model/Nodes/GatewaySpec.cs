namespace Cascade.Model;

/// <summary>Settings of an API gateway.</summary>
public sealed record GatewaySpec
{
    /// <summary>Token-bucket rate limit, if any.</summary>
    public RateLimit? RateLimit { get; init; }
}
