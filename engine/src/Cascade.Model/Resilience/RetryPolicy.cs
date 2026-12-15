namespace Cascade.Model;

/// <summary>Retries of failed outbound calls.</summary>
public sealed record RetryPolicy
{
    /// <summary>Whether failed calls are retried.</summary>
    public required bool Enabled { get; init; }

    /// <summary>Total attempts including the first.</summary>
    public required int MaxAttempts { get; init; }

    /// <summary>Delay growth between attempts.</summary>
    public required RetryBackoff Backoff { get; init; }

    /// <summary>Delay before the first retry, in milliseconds.</summary>
    public required int InitialMs { get; init; }

    /// <summary>Largest delay between attempts, in milliseconds.</summary>
    public required int MaxMs { get; init; }

    /// <summary>Whether delays are randomized to avoid synchronized retries.</summary>
    public required bool Jitter { get; init; }
}
