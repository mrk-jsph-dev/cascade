using Cascade.Simulation.Kernel;
using Cascade.Simulation.Runtime;

namespace Cascade.Simulation.Tests;

public class RuntimeComponentTests
{
    [Fact]
    public void Exp_is_within_one_ulp_of_platform_exp()
    {
        var rng = new Pcg32(5, 9);
        for (int i = 0; i < 200_000; i++)
        {
            double x = (rng.NextDouble() - 0.5) * (i % 3 == 0 ? 1400 : 20);
            double actual = DeterministicMath.Exp(x);
            double expected = Math.Exp(x);
            long ulps = Math.Abs(BitConverter.DoubleToInt64Bits(actual) - BitConverter.DoubleToInt64Bits(expected));
            Assert.True(ulps <= 1, $"exp({x:R}) = {actual:R}, platform {expected:R}");
        }
    }

    [Theory]
    [InlineData(0.5, 0.0)]
    [InlineData(0.975, 1.959963984540054)]
    [InlineData(0.99, 2.326347874040841)]
    [InlineData(0.001, -3.090232306167813)]
    public void Normal_quantile_matches_reference_values(double p, double z) =>
        Assert.Equal(z, DeterministicMath.NormalQuantile(p), 1e-8);

    [Fact]
    public void Lognormal_samples_match_their_median_and_p99()
    {
        SampledDistribution d = SampledDistribution.From(new LogNormalDistribution { P50Us = 10_000, P99Us = 100_000 });
        var rng = Pcg32.ForEntity(1, "test");
        long[] samples = [.. Enumerable.Range(0, 100_000).Select(_ => d.Sample(rng)).Order()];
        Assert.InRange(samples[50_000], 9_700, 10_300);
        Assert.InRange(samples[99_000], 93_000, 107_000);
    }

    [Fact]
    public void Histogram_percentiles_are_within_bin_error()
    {
        var histogram = new LatencyHistogram();
        for (int v = 1; v <= 10_000; v++)
        {
            histogram.Record(v * 100);
        }

        Assert.InRange(histogram.Percentile(500), 500_000 * 0.94, 500_000 * 1.07);
        Assert.InRange(histogram.Percentile(990), 990_000 * 0.94, 990_000 * 1.07);
        Assert.Equal(1_000_000, histogram.Max);
        Assert.Equal(7, histogram.Percentile(500) >= 0 ? LatencyHistogram.BinOf(7) : -1);
    }

    [Fact]
    public void Breaker_opens_on_failure_ratio_and_closes_after_successful_probe()
    {
        var breaker = new CircuitBreaker(new CircuitBreakerPolicy { Enabled = true, FailureRatio = 0.5, MinThroughput = 4, WindowMs = 1000, BreakMs = 500 });
        Assert.Null(breaker.Record(0, true));
        Assert.Null(breaker.Record(1, false));
        Assert.Null(breaker.Record(2, true));
        Assert.Equal(BreakerState.Open, breaker.Record(3, false));
        Assert.False(breaker.TryAcquire());
        Assert.False(breaker.TryHalfOpen(breaker.Generation - 1));
        Assert.True(breaker.TryHalfOpen(breaker.Generation));
        Assert.True(breaker.TryAcquire());
        Assert.False(breaker.TryAcquire());
        Assert.Equal(BreakerState.Closed, breaker.Record(600_000, true));
        Assert.True(breaker.TryAcquire());
    }

    [Fact]
    public void Breaker_forgets_failures_outside_its_window()
    {
        var breaker = new CircuitBreaker(new CircuitBreakerPolicy { Enabled = true, FailureRatio = 0.5, MinThroughput = 4, WindowMs = 1000, BreakMs = 500 });
        breaker.Record(0, false);
        breaker.Record(1, false);
        breaker.Record(2, false);
        Assert.Null(breaker.Record(2_000_000, false));
        Assert.Equal(BreakerState.Closed, breaker.State);
    }

    [Fact]
    public void Token_bucket_admits_burst_then_sustained_rate()
    {
        var bucket = new TokenBucket(10, 5);
        Assert.Equal(5, Enumerable.Range(0, 20).Count(_ => bucket.TryTake(0)));
        Assert.False(bucket.TryTake(99_999));
        Assert.True(bucket.TryTake(100_000));
    }

    [Theory]
    [InlineData(RetryBackoff.Fixed, 1, 100_000)]
    [InlineData(RetryBackoff.Fixed, 3, 100_000)]
    [InlineData(RetryBackoff.Exponential, 1, 100_000)]
    [InlineData(RetryBackoff.Exponential, 3, 400_000)]
    [InlineData(RetryBackoff.Exponential, 9, 1_000_000)]
    public void Backoff_doubles_up_to_the_cap(RetryBackoff kind, int failedAttempt, long expected)
    {
        var policy = new RetryPolicy { Enabled = true, MaxAttempts = 10, Backoff = kind, InitialMs = 100, MaxMs = 1000, Jitter = false };
        Assert.Equal(expected, SimulationRun.Backoff(policy, failedAttempt, new Pcg32(1, 1)));
    }

    [Fact]
    public void Jittered_backoff_stays_between_half_and_full_delay()
    {
        var policy = new RetryPolicy { Enabled = true, MaxAttempts = 10, Backoff = RetryBackoff.Fixed, InitialMs = 100, MaxMs = 1000, Jitter = true };
        var rng = new Pcg32(3, 3);
        Assert.All(Enumerable.Range(0, 1000), _ => Assert.InRange(SimulationRun.Backoff(policy, 1, rng), 50_000, 100_000));
    }

    [Fact]
    public void Event_log_drains_in_bounded_batches_and_keeps_only_pending_records()
    {
        var log = new EventLog(4);
        for (int i = 0; i < 10; i++)
        {
            log.Append(i, EventKind.Acked, i, -1, i, i, -i);
        }

        Assert.Equal(4 * EventLog.RecordSize, log.DrainBatch(4).Length);
        Assert.Equal(6, log.PendingCount);
        Assert.Equal(new SimEventRecord(4, EventKind.Acked, 4, -1, 4, 4, -4), log[4]);
        Assert.Throws<ArgumentOutOfRangeException>(() => log[3]);
        Assert.Equal(6 * EventLog.RecordSize, log.DrainBatch().Length);
        Assert.Equal(10, log.Count);
    }
}
