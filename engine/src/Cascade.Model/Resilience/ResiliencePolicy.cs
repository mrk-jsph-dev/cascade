namespace Cascade.Model;

/// <summary>Policies applied to the outbound calls a component makes.</summary>
public sealed record ResiliencePolicy
{
    /// <summary>Per-attempt timeout in milliseconds.</summary>
    public required int TimeoutMs { get; init; }

    /// <summary>Retry policy.</summary>
    public required RetryPolicy Retry { get; init; }

    /// <summary>Circuit breaker policy.</summary>
    public required CircuitBreakerPolicy CircuitBreaker { get; init; }
}
