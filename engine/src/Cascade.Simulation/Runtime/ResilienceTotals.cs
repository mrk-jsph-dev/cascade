namespace Cascade.Simulation.Runtime;

/// <summary>Outbound call attempts and the policies that acted on them.</summary>
public sealed record ResilienceTotals
{
    /// <summary>Call attempts made by components (client requests excluded).</summary>
    public required long CallAttempts { get; init; }

    /// <summary>Attempts that failed, including timeouts.</summary>
    public required long CallFailures { get; init; }

    /// <summary>Retries scheduled.</summary>
    public required long Retries { get; init; }

    /// <summary>Calls refused by an open circuit breaker.</summary>
    public required long CircuitOpenRejections { get; init; }

    /// <summary>Breaker openings.</summary>
    public required long BreakerOpened { get; init; }

    /// <summary>Breaker transitions to half-open.</summary>
    public required long BreakerHalfOpened { get; init; }

    /// <summary>Breaker closings after a successful probe.</summary>
    public required long BreakerClosed { get; init; }
}
