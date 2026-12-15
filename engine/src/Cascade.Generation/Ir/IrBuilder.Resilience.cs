using System.Globalization;

namespace Cascade.Generation.Ir;

internal sealed partial class IrBuilder
{
    // Lower bounds of the [Range] attributes on Polly 8's TimeoutStrategyOptions, RetryStrategyOptions
    // and CircuitBreakerStrategyOptions; options outside them fail validation when the pipeline is
    // built. The upper bound of each is one day, above every value the model allows.
    private const int PollyMinTimeoutMs = 10;
    private const int PollyMinBreakerWindowMs = 500;
    private const int PollyMinBreakDurationMs = 500;
    private const int PollyMinThroughput = 2;

    private ResilienceIr BuildResilience(Node caller, ResiliencePolicy policy, HttpEdge edge)
    {
        int attemptTimeout = Raise(caller, "attempt timeout", edge.Spec.TimeoutMs ?? policy.TimeoutMs, PollyMinTimeoutMs, "ms");
        RetryPolicy retry = policy.Retry;
        bool retries = retry.Enabled && retry.MaxAttempts > 1;
        int retryCount = retries ? retry.MaxAttempts - 1 : 0;
        int delay = Math.Max(retry.InitialMs, 0);
        int maxDelay = Math.Max(retry.MaxMs, delay);

        // The total timeout bounds the whole call: every attempt plus the backoff between attempts,
        // without jitter (jitter can only shorten an exponential delay's upper bound in Polly).
        long total = (long)attemptTimeout * (retryCount + 1);
        for (int attempt = 0; attempt < retryCount; attempt++)
        {
            long wait = retry.Backoff == RetryBackoff.Exponential ? (long)Math.Min(delay * Math.Pow(2, attempt), maxDelay) : delay;
            total += wait;
        }

        // FailureRatio's [Range] is [0, 1], the same range the model allows, so it needs no adjustment.
        CircuitBreakerPolicy breaker = policy.CircuitBreaker;

        return new ResilienceIr
        {
            TotalTimeoutMs = (int)Math.Min(total, int.MaxValue),
            AttemptTimeoutMs = attemptTimeout,
            Retry = retries,
            RetryAttempts = retryCount,
            BackoffType = retry.Backoff == RetryBackoff.Exponential ? "Exponential" : "Constant",
            RetryDelayMs = delay,
            RetryMaxDelayMs = maxDelay,
            Jitter = retry.Jitter,
            CircuitBreaker = breaker.Enabled,
            FailureRatio = Math.Clamp(breaker.FailureRatio, 0, 1).ToString("0.###", CultureInfo.InvariantCulture),
            MinimumThroughput = breaker.Enabled ? Raise(caller, "circuit-breaker minimum throughput", breaker.MinThroughput, PollyMinThroughput, " calls") : breaker.MinThroughput,
            SamplingDurationMs = breaker.Enabled ? Raise(caller, "circuit-breaker window", breaker.WindowMs, PollyMinBreakerWindowMs, "ms") : breaker.WindowMs,
            BreakDurationMs = breaker.Enabled ? Raise(caller, "circuit-breaker break duration", breaker.BreakMs, PollyMinBreakDurationMs, "ms") : breaker.BreakMs,
        };
    }

    private int Raise(Node caller, string what, int value, int minimum, string unit)
    {
        if (value >= minimum)
        {
            return value;
        }

        string message = $"{caller.Name}'s {what} of {value}{unit} is below Polly's minimum; generated code uses {minimum}{unit}.";
        if (!_notes.Exists(n => n.Message == message))
        {
            Note(message, caller.Id);
        }

        return minimum;
    }
}
