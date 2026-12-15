namespace Cascade.Generation.Ir;

/// <summary>
/// Resilience pipeline of a client, already within Polly's option limits. Values are in
/// milliseconds; <see cref="RetryAttempts"/> counts retries, not total attempts.
/// </summary>
internal sealed record ResilienceIr
{
    public required int TotalTimeoutMs { get; init; }
    public required int AttemptTimeoutMs { get; init; }
    public required bool Retry { get; init; }
    public required int RetryAttempts { get; init; }
    public required string BackoffType { get; init; }
    public required int RetryDelayMs { get; init; }
    public required int RetryMaxDelayMs { get; init; }
    public required bool Jitter { get; init; }
    public required bool CircuitBreaker { get; init; }
    public required string FailureRatio { get; init; }
    public required int MinimumThroughput { get; init; }
    public required int SamplingDurationMs { get; init; }
    public required int BreakDurationMs { get; init; }
}
