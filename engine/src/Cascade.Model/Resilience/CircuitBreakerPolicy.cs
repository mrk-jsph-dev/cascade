namespace Cascade.Model;

/// <summary>Circuit breaker on outbound calls.</summary>
public sealed record CircuitBreakerPolicy
{
    /// <summary>Whether the breaker is active.</summary>
    public required bool Enabled { get; init; }

    /// <summary>Failure ratio in the sampling window that opens the circuit, in [0, 1].</summary>
    public required double FailureRatio { get; init; }

    /// <summary>Calls required in the window before the ratio is evaluated.</summary>
    public required int MinThroughput { get; init; }

    /// <summary>Sampling window in milliseconds.</summary>
    public required int WindowMs { get; init; }

    /// <summary>Time the circuit stays open, in milliseconds.</summary>
    public required int BreakMs { get; init; }
}
