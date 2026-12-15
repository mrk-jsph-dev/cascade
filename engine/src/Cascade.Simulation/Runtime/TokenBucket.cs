namespace Cascade.Simulation.Runtime;

/// <summary>
/// Token-bucket rate limiter in integer arithmetic: tokens are counted in millionths, so a refill of
/// <c>permitsPerSecond</c> tokens per second is exactly <c>permitsPerSecond</c> millionths per microsecond.
/// </summary>
/// <remarks>
/// The bucket holds at most <c>max(burst, 1)</c> tokens and starts full; each request takes one.
/// A sustained rate of <c>permitsPerSecond</c> is admitted, with up to <c>burst</c> extra requests
/// absorbed after an idle period.
/// </remarks>
internal sealed class TokenBucket(int permitsPerSecond, int burst)
{
    private const long Scale = 1_000_000;

    private readonly long _capacity = Math.Max(burst, 1) * Scale;
    private long _tokens = Math.Max(burst, 1) * Scale;
    private long _refilledAt;

    public bool TryTake(long now)
    {
        _tokens = Math.Min(_capacity, _tokens + ((now - _refilledAt) * permitsPerSecond));
        _refilledAt = now;
        if (_tokens < Scale)
        {
            return false;
        }

        _tokens -= Scale;
        return true;
    }
}
