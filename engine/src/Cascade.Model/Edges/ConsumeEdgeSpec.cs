namespace Cascade.Model;

/// <summary>Settings of a consume edge.</summary>
public sealed record ConsumeEdgeSpec
{
    /// <summary>Handling of redelivered messages.</summary>
    public required ConsumerIdempotency Idempotency { get; init; }
}
