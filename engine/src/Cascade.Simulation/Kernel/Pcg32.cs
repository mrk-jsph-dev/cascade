namespace Cascade.Simulation.Kernel;

/// <summary>
/// PCG32 (XSH-RR variant) pseudo-random generator: a 64-bit linear congruential state
/// advanced with a fixed multiplier and an odd per-stream increment, output through an
/// xorshift-high followed by a data-dependent rotation to 32 bits.
/// </summary>
/// <remarks>
/// The algorithm is fully specified here rather than delegated to <see cref="System.Random"/>,
/// whose implementation may change between runtime versions; simulation replays depend on the
/// sequence being bit-identical on every runtime and build. It is a class rather than a struct
/// because the generator is stateful: copying a mutable struct silently forks the sequence.
/// </remarks>
public sealed class Pcg32
{
    private const ulong Multiplier = 6364136223846793005UL;
    private const double TwoPow53Inverse = 1.0 / 9007199254740992.0;

    private ulong _state;
    private readonly ulong _increment;

    /// <summary>
    /// Initializes the generator exactly like the reference <c>pcg32_srandom_r(seed, stream)</c>,
    /// so output can be checked against published test vectors.
    /// </summary>
    /// <param name="seed">Initial state contribution.</param>
    /// <param name="stream">Stream selector; distinct values give statistically independent sequences.</param>
    public Pcg32(ulong seed, ulong stream)
    {
        _increment = (stream << 1) | 1UL;
        NextUInt32();
        _state += seed;
        NextUInt32();
    }

    /// <summary>
    /// Creates the generator owned by one simulated entity. The stream is derived from a stable
    /// hash of <paramref name="entityKey"/> instead of creation order, so adding or removing other
    /// entities never shifts this entity's sequence. Two model variants that share a traffic
    /// source key therefore receive the identical arrival sequence (common random numbers).
    /// </summary>
    /// <param name="seed">Scenario seed.</param>
    /// <param name="entityKey">Stable entity identifier, for example <c>"node:payment"</c>.</param>
    public static Pcg32 ForEntity(uint seed, string entityKey) =>
        new(seed, StableHash.Fnv1a64(entityKey));

    /// <summary>Returns the next uniformly distributed 32-bit value.</summary>
    public uint NextUInt32()
    {
        ulong previous = _state;
        _state = unchecked((previous * Multiplier) + _increment);
        uint xorShifted = (uint)(((previous >> 18) ^ previous) >> 27);
        int rotation = (int)(previous >> 59);
        return (xorShifted >> rotation) | (xorShifted << (-rotation & 31));
    }

    /// <summary>
    /// Returns a uniform double in [0, 1) with 53 random mantissa bits, assembled from two
    /// draws (27 + 26 bits) so every representable step of 2^-53 is reachable.
    /// </summary>
    public double NextDouble()
    {
        ulong high = NextUInt32() >> 5;
        ulong low = NextUInt32() >> 6;
        return ((high << 26) | low) * TwoPow53Inverse;
    }

    /// <summary>Returns a uniform double in (0, 1]; never zero, so it is safe as a logarithm argument.</summary>
    public double NextDoubleExclusiveZero() => 1.0 - NextDouble();

    /// <summary>
    /// Returns true with the given probability. Values at or below 0 and at or above 1 short-circuit
    /// without consuming a draw, so a disabled failure mode does not perturb the stream.
    /// </summary>
    /// <param name="probability">Probability of returning true.</param>
    public bool NextBernoulli(double probability) =>
        probability > 0 && (probability >= 1 || NextDouble() < probability);

    /// <summary>
    /// Samples an exponential duration by inverse transform, <c>-ln(U) × mean</c>, truncated to
    /// whole microseconds. Uses <see cref="DeterministicMath.Log"/> so the result does not depend
    /// on the platform math library. Results are clamped to <c>long.MaxValue / 2</c> so adding the
    /// sample to a virtual timestamp cannot overflow.
    /// </summary>
    /// <param name="meanMicros">Mean duration in microseconds; non-positive means zero.</param>
    public long NextExponentialMicros(double meanMicros)
    {
        if (meanMicros <= 0)
        {
            return 0;
        }

        double sample = -DeterministicMath.Log(NextDoubleExclusiveZero()) * meanMicros;
        return sample >= long.MaxValue / 2 ? long.MaxValue / 2 : (long)sample;
    }
}
