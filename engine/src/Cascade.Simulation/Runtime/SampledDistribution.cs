using Cascade.Model;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

/// <summary>
/// A latency distribution prepared for repeated sampling: the log-normal shape parameter is
/// computed once instead of on every draw.
/// </summary>
/// <remarks>
/// A log-normal with median m and 99th percentile p99 has μ = ln m and σ = ln(p99 / m) / z₀.₉₉,
/// where z₀.₉₉ ≈ 2.3263 is the standard normal 99th percentile. A sample is m · e^(σ·Z) with Z drawn
/// by inverse transform from one uniform value. Results are clamped to <see cref="MaxMicros"/> so
/// a heavy tail can never push virtual time past the longest supported run.
/// </remarks>
internal sealed class SampledDistribution
{
    /// <summary>Longest single duration a sample may take: one hour, the longest scenario.</summary>
    public const long MaxMicros = 3_600_000_000;

    private const double Z99 = 2.3263478740408408;
    private const double MinUniform = 1.0 / 9007199254740992.0;

    private readonly Kind _kind;
    private readonly long _a;
    private readonly long _b;
    private readonly double _sigma;

    private SampledDistribution(Kind kind, long a, long b, double sigma)
    {
        _kind = kind;
        _a = a;
        _b = b;
        _sigma = sigma;
    }

    /// <summary>A distribution that always returns zero.</summary>
    public static SampledDistribution Zero { get; } = new(Kind.Fixed, 0, 0, 0);

    /// <summary>Median of the distribution in microseconds, used for display and summaries.</summary>
    public long MedianMicros => _kind switch
    {
        Kind.Uniform => _a + ((_b - _a) / 2),
        _ => _a,
    };

    public static SampledDistribution From(Distribution? distribution) => distribution switch
    {
        null => Zero,
        FixedDistribution f => new(Kind.Fixed, Clamp(f.ValueUs), 0, 0),
        UniformDistribution u when u.MaxUs <= u.MinUs => new(Kind.Fixed, Clamp(u.MinUs), 0, 0),
        UniformDistribution u => new(Kind.Uniform, Clamp(u.MinUs), Clamp(u.MaxUs), 0),
        LogNormalDistribution l when l.P50Us <= 0 || l.P99Us <= l.P50Us => new(Kind.Fixed, Clamp(Math.Max(l.P50Us, 0)), 0, 0),
        LogNormalDistribution l => new(
            Kind.LogNormal,
            l.P50Us,
            0,
            (DeterministicMath.Log(l.P99Us) - DeterministicMath.Log(l.P50Us)) / Z99),
        _ => throw new ArgumentOutOfRangeException(nameof(distribution), distribution.GetType().Name, "Unknown distribution."),
    };

    /// <summary>Draws one duration in microseconds. Fixed distributions consume no random numbers.</summary>
    /// <param name="random">The owning entity's stream.</param>
    public long Sample(Pcg32 random)
    {
        switch (_kind)
        {
            case Kind.Fixed:
                return _a;
            case Kind.Uniform:
                long span = _b - _a + 1;
                return Math.Min(_a + (long)(random.NextDouble() * span), _b);
            default:
                double u = Math.Max(random.NextDouble(), MinUniform);
                double value = _a * DeterministicMath.Exp(_sigma * DeterministicMath.NormalQuantile(u));
                return value >= MaxMicros ? MaxMicros : (long)value;
        }
    }

    private static long Clamp(long micros) => Math.Clamp(micros, 0, MaxMicros);

    private enum Kind : byte
    {
        Fixed,
        Uniform,
        LogNormal,
    }
}
