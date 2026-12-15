using System.Numerics;

namespace Cascade.Simulation.Runtime;

/// <summary>
/// Log-linear latency histogram with integer bins, so percentiles are exact functions of the
/// recorded values and identical on every runtime.
/// </summary>
/// <remarks>
/// Values below 16 µs get one bin each. Above that, every power of two is split into 8 equal
/// sub-bins (the three bits after the leading one), which bounds the relative error of a reported
/// percentile at 1/16 = 6.25 %. 240 bins cover the whole int32 microsecond range (about 35 minutes);
/// longer values fall into the last bin.
/// </remarks>
internal sealed class LatencyHistogram
{
    private const int LinearBins = 16;
    private const int SubBinBits = 3;
    private const int BinCount = LinearBins + ((31 - 4) * (1 << SubBinBits)) + (1 << SubBinBits);

    private readonly long[] _counts = new long[BinCount];

    public long Count { get; private set; }

    public long Max { get; private set; }

    public void Record(long micros)
    {
        micros = Math.Clamp(micros, 0, int.MaxValue);
        _counts[BinOf(micros)]++;
        Count++;
        if (micros > Max)
        {
            Max = micros;
        }
    }

    /// <summary>
    /// The value at percentile <paramref name="permille"/>/1000: the midpoint of the bin holding the
    /// ⌈count × q⌉-th smallest value. Returns 0 when empty.
    /// </summary>
    public long Percentile(int permille)
    {
        if (Count == 0)
        {
            return 0;
        }

        long rank = Math.Max(1, ((Count * permille) + 999) / 1000);
        long seen = 0;
        for (int bin = 0; bin < BinCount; bin++)
        {
            seen += _counts[bin];
            if (seen >= rank)
            {
                return Math.Min(Midpoint(bin), Max);
            }
        }

        return Max;
    }

    public void Clear()
    {
        Array.Clear(_counts);
        Count = 0;
        Max = 0;
    }

    internal static int BinOf(long micros)
    {
        if (micros < LinearBins)
        {
            return (int)micros;
        }

        int exponent = 63 - BitOperations.LeadingZeroCount((ulong)micros);
        int sub = (int)(micros >> (exponent - SubBinBits)) & ((1 << SubBinBits) - 1);
        return Math.Min(LinearBins + ((exponent - 4) << SubBinBits) + sub, BinCount - 1);
    }

    private static long Midpoint(int bin)
    {
        if (bin < LinearBins)
        {
            return bin;
        }

        int exponent = ((bin - LinearBins) >> SubBinBits) + 4;
        int sub = (bin - LinearBins) & ((1 << SubBinBits) - 1);
        long width = 1L << (exponent - SubBinBits);
        long lower = (1L << exponent) + (sub * width);
        return lower + (width / 2);
    }
}
