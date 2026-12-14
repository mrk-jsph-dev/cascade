namespace Cascade.Simulation.Kernel;

/// <summary>
/// Transcendental functions implemented in plain IEEE-754 double arithmetic.
/// <see cref="Math.Log(double)"/> delegates to the platform libm (Apple libm, glibc,
/// emscripten musl in WebAssembly), which may differ in the last ulp. A one-ulp
/// difference can flip a truncated microsecond and diverge a whole run, so every
/// sampling path uses these ports instead. Basic operations (+ - * / sqrt) are
/// correctly rounded by IEEE-754 and therefore already deterministic.
/// </summary>
public static class DeterministicMath
{
    private const double Ln2Hi = 6.93147180369123816490e-01;
    private const double Ln2Lo = 1.90821492927058770002e-10;
    private const double Two54 = 1.80143985094819840000e+16;
    private const double Lg1 = 6.666666666666735130e-01;
    private const double Lg2 = 3.999999999940941908e-01;
    private const double Lg3 = 2.857142874366239149e-01;
    private const double Lg4 = 2.222219843214978396e-01;
    private const double Lg5 = 1.818357216161805012e-01;
    private const double Lg6 = 1.531383769920937332e-01;
    private const double Lg7 = 1.479819860511658591e-01;

    /// <summary>
    /// Natural logarithm; a port of fdlibm <c>__ieee754_log</c> (e_log.c), accurate to within 1 ulp.
    /// </summary>
    /// <remarks>
    /// Argument reduction writes x = 2^k × (1 + f) with √2/2 ≤ 1 + f &lt; √2, reading k and f directly
    /// from the IEEE-754 bit pattern (subnormals are first scaled by 2^54). Then
    /// log(1 + f) = f − s(f − R) with s = f / (2 + f), where R is a degree-14 minimax polynomial in s
    /// evaluated through the Lg1..Lg7 coefficients. The result is k × ln2 + log(1 + f), with ln2 split
    /// into high and low parts so k × ln2_hi is exact.
    /// </remarks>
    /// <param name="x">Input value.</param>
    /// <returns>ln(x); −∞ for 0, NaN for negative input, +∞ for +∞.</returns>
    public static double Log(double x)
    {
        long bits = BitConverter.DoubleToInt64Bits(x);
        int hx = (int)(bits >> 32);
        uint lx = (uint)bits;
        int k = 0;

        if (hx < 0x00100000)
        {
            if (((hx & 0x7fffffff) | (int)lx) == 0)
            {
                return double.NegativeInfinity;
            }

            if (hx < 0)
            {
                return double.NaN;
            }

            k -= 54;
            x *= Two54; // scale subnormal up
            bits = BitConverter.DoubleToInt64Bits(x);
            hx = (int)(bits >> 32);
            lx = (uint)bits;
        }

        if (hx >= 0x7ff00000)
        {
            return x + x;
        }

        k += (hx >> 20) - 1023;
        hx &= 0x000fffff;
        int i = (hx + 0x95f64) & 0x100000;
        x = BitConverter.Int64BitsToDouble(((long)(hx | (i ^ 0x3ff00000)) << 32) | lx); // normalize x or x/2
        k += i >> 20;
        double f = x - 1.0;
        double dk;

        if ((0x000fffff & (2 + hx)) < 3)
        {
            // -2^-20 <= f < 2^-20
            if (f == 0.0)
            {
                if (k == 0)
                {
                    return 0.0;
                }

                dk = k;
                return dk * Ln2Hi + dk * Ln2Lo;
            }

            double r0 = f * f * (0.5 - 0.33333333333333333 * f);
            if (k == 0)
            {
                return f - r0;
            }

            dk = k;
            return dk * Ln2Hi - ((r0 - dk * Ln2Lo) - f);
        }

        double s = f / (2.0 + f);
        dk = k;
        double z = s * s;
        i = hx - 0x6147a;
        double w = z * z;
        int j = 0x6b851 - hx;
        double t1 = w * (Lg2 + w * (Lg4 + w * Lg6));
        double t2 = z * (Lg1 + w * (Lg3 + w * (Lg5 + w * Lg7)));
        i |= j;
        double r = t2 + t1;

        if (i > 0)
        {
            double hfsq = 0.5 * f * f;
            if (k == 0)
            {
                return f - (hfsq - s * (hfsq + r));
            }

            return dk * Ln2Hi - ((hfsq - (s * (hfsq + r) + dk * Ln2Lo)) - f);
        }

        if (k == 0)
        {
            return f - s * (f - r);
        }

        return dk * Ln2Hi - ((s * (f - r) - dk * Ln2Lo) - f);
    }
}
