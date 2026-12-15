namespace Cascade.Simulation.Runtime;

/// <summary>Circuit-breaker state. The numeric values appear in edge metric rows.</summary>
public enum BreakerState
{
    /// <summary>The connection has no circuit breaker.</summary>
    None = 0,

    /// <summary>Calls flow normally while failures are counted.</summary>
    Closed = 1,

    /// <summary>Calls fail immediately until the break elapses.</summary>
    Open = 2,

    /// <summary>One probe call is allowed; its outcome closes or reopens the breaker.</summary>
    HalfOpen = 3,
}
