using Cascade.Model;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

/// <summary>
/// Arrival times of one traffic profile.
/// </summary>
/// <remarks>
/// <para>
/// Poisson traffic draws exponential inter-arrival gaps from the profile's own random stream, so
/// two architectures run with the same seed receive the same workload.
/// </para>
/// <para>
/// The other patterns are deterministic. With Λ(t) the expected number of arrivals by time t (the
/// integral of the rate), the k-th arrival happens at Λ⁻¹(k). Each pattern's rate is piecewise
/// constant or linear, so Λ⁻¹ has a closed form. Computing every arrival from k, instead of adding
/// gaps, keeps rounding error from accumulating over long runs.
/// </para>
/// </remarks>
internal sealed class ArrivalSchedule
{
    private readonly TrafficPattern _pattern;
    private readonly double _durationSeconds;
    private readonly Pcg32 _random;
    private long _k;

    public ArrivalSchedule(TrafficPattern pattern, long durationMicros, Pcg32 random)
    {
        _pattern = pattern;
        _durationSeconds = durationMicros / 1e6;
        _random = random;
    }

    /// <summary>Time of the next arrival after one at <paramref name="now"/>, or <see cref="long.MaxValue"/> when there is none.</summary>
    public long Next(long now)
    {
        if (_pattern is PoissonTraffic poisson)
        {
            return poisson.MeanRps <= 0 ? long.MaxValue : now + Math.Max(1, _random.NextExponentialMicros(1e6 / poisson.MeanRps));
        }

        _k++;
        double seconds = InverseCumulative(_k);
        if (double.IsNaN(seconds) || seconds >= _durationSeconds)
        {
            return long.MaxValue;
        }

        // Arrivals never go back in time, even if two fall into the same microsecond.
        return Math.Max(now, (long)(seconds * 1e6));
    }

    private double InverseCumulative(double k) => _pattern switch
    {
        ConstantTraffic c => c.Rps > 0 ? k / c.Rps : double.NaN,
        StepTraffic s => Step(s.FromRps, s.ToRps, s.AtMs / 1000.0, k),
        RampTraffic r => Ramp(r.FromRps, r.ToRps, _durationSeconds, k),
        BurstTraffic b => Burst(b, k),
        _ => double.NaN,
    };

    private static double Step(double from, double to, double at, double k)
    {
        double before = from * at;
        if (k <= before && from > 0)
        {
            return k / from;
        }

        return to > 0 ? at + ((k - before) / to) : double.NaN;
    }

    // Λ(t) = r₀t + (r₁ − r₀)t² / 2D, solved for t with the root that is non-negative.
    private static double Ramp(double from, double to, double duration, double k)
    {
        if (from == to)
        {
            return from > 0 ? k / from : double.NaN;
        }

        double slope = (to - from) / duration;
        double discriminant = (from * from) + (2 * slope * k);
        if (discriminant < 0)
        {
            return double.NaN;
        }

        return (Math.Sqrt(discriminant) - from) / slope;
    }

    private static double Burst(BurstTraffic b, double k)
    {
        double period = b.PeriodMs / 1000.0;
        double burst = Math.Min(b.BurstMs, b.PeriodMs) / 1000.0;
        double inBurst = b.BurstRps * burst;
        double perPeriod = inBurst + (b.BaseRps * (period - burst));
        if (perPeriod <= 0)
        {
            return double.NaN;
        }

        double periods = Math.Floor(k / perPeriod);
        double remainder = k - (periods * perPeriod);
        if (remainder <= 0)
        {
            return periods * period;
        }

        double offset = remainder <= inBurst
            ? remainder / b.BurstRps
            : burst + ((remainder - inBurst) / b.BaseRps);
        return (periods * period) + offset;
    }
}
