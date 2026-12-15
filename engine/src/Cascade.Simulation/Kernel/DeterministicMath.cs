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
    private const double InvLn2 = 1.44269504088896338700e+00;
    private const double ExpOverflow = 7.09782712893383973096e+02;
    private const double ExpUnderflow = -7.45133219101941108420e+02;
    private const double TwoM1000 = 9.33263618503218878990e-302;
    private const double P1 = 1.66666666666666019037e-01;
    private const double P2 = -2.77777777770155933842e-03;
    private const double P3 = 6.61375632143793436117e-05;
    private const double P4 = -1.65339022054652515390e-06;
    private const double P5 = 4.13813679705723846039e-08;

    // Acklam's rational approximation of the standard normal quantile (relative error < 1.15e-9).
    private static readonly double[] QuantileA = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    private static readonly double[] QuantileB = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    private static readonly double[] QuantileC = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    private static readonly double[] QuantileD = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    private const double QuantileLow = 0.02425;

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

    /// <summary>
    /// Exponential function; a port of fdlibm <c>__ieee754_exp</c> (e_exp.c), accurate to within 1 ulp.
    /// </summary>
    /// <remarks>
    /// Argument reduction writes x = k × ln2 + r with |r| ≤ ln2 / 2, using the same split ln2 as
    /// <see cref="Log"/> so k × ln2_hi is exact. exp(r) is evaluated through a degree-5 minimax
    /// polynomial in r² (P1..P5) as 1 + r + r·c / (2 − c), and the result is scaled by 2^k by adding
    /// k to the IEEE-754 exponent field directly.
    /// </remarks>
    /// <param name="x">Input value.</param>
    /// <returns>e^x; +∞ on overflow, 0 on underflow, NaN for NaN.</returns>
    public static double Exp(double x)
    {
        long bits = BitConverter.DoubleToInt64Bits(x);
        uint hx = (uint)(bits >> 32);
        int xsb = (int)(hx >> 31);
        hx &= 0x7fffffff;

        if (hx >= 0x40862E42)
        {
            if (hx >= 0x7ff00000)
            {
                if (((hx & 0xfffff) | (uint)bits) != 0)
                {
                    return x + x;
                }

                return xsb == 0 ? x : 0.0;
            }

            if (x > ExpOverflow)
            {
                return double.PositiveInfinity;
            }

            if (x < ExpUnderflow)
            {
                return 0.0;
            }
        }

        double hi = 0;
        double lo = 0;
        int k = 0;
        if (hx > 0x3fd62e42)
        {
            // |x| > 0.5 ln2
            if (hx < 0x3FF0A2B2)
            {
                // |x| < 1.5 ln2
                hi = xsb == 0 ? x - Ln2Hi : x + Ln2Hi;
                lo = xsb == 0 ? Ln2Lo : -Ln2Lo;
                k = 1 - xsb - xsb;
            }
            else
            {
                k = (int)((InvLn2 * x) + (xsb == 0 ? 0.5 : -0.5));
                double t = k;
                hi = x - (t * Ln2Hi);
                lo = t * Ln2Lo;
            }

            x = hi - lo;
        }
        else if (hx < 0x3e300000)
        {
            // |x| < 2^-28: exp(x) rounds to 1 + x.
            return 1.0 + x;
        }

        double tt = x * x;
        double c = x - (tt * (P1 + (tt * (P2 + (tt * (P3 + (tt * (P4 + (tt * P5)))))))));
        if (k == 0)
        {
            return 1.0 - (((x * c) / (c - 2.0)) - x);
        }

        double y = 1.0 - ((lo - ((x * c) / (2.0 - c))) - hi);
        if (k >= -1021)
        {
            return BitConverter.Int64BitsToDouble(BitConverter.DoubleToInt64Bits(y) + ((long)k << 52));
        }

        return BitConverter.Int64BitsToDouble(BitConverter.DoubleToInt64Bits(y) + ((long)(k + 1000) << 52)) * TwoM1000;
    }

    /// <summary>
    /// Inverse of the standard normal cumulative distribution function (the probit), using Acklam's
    /// rational approximation: a central region and two tails, the tails rewritten in
    /// q = √(−2 ln p) so the approximation stays accurate as p approaches 0 or 1.
    /// </summary>
    /// <param name="p">Probability in the open interval (0, 1).</param>
    /// <returns>z such that Φ(z) = p, with relative error below 1.15 × 10⁻⁹.</returns>
    public static double NormalQuantile(double p)
    {
        ArgumentOutOfRangeException.ThrowIfLessThanOrEqual(p, 0.0);
        ArgumentOutOfRangeException.ThrowIfGreaterThanOrEqual(p, 1.0);
        double[] a = QuantileA;
        double[] b = QuantileB;
        double[] c = QuantileC;
        double[] d = QuantileD;

        if (p < QuantileLow)
        {
            double q = Math.Sqrt(-2.0 * Log(p));
            return Tail(q);
        }

        if (p > 1.0 - QuantileLow)
        {
            double q = Math.Sqrt(-2.0 * Log(1.0 - p));
            return -Tail(q);
        }

        double m = p - 0.5;
        double r = m * m;
        return (((((((((((a[0] * r) + a[1]) * r) + a[2]) * r) + a[3]) * r) + a[4]) * r) + a[5]) * m)
            / (((((((((b[0] * r) + b[1]) * r) + b[2]) * r) + b[3]) * r) + b[4]) * r + 1.0);

        double Tail(double q) =>
            ((((((((((c[0] * q) + c[1]) * q) + c[2]) * q) + c[3]) * q) + c[4]) * q) + c[5])
            / ((((((((d[0] * q) + d[1]) * q) + d[2]) * q) + d[3]) * q) + 1.0);
    }
}
