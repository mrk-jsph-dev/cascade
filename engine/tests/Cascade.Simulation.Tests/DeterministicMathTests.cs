using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Tests;

public class DeterministicMathTests
{
    [Theory]
    [InlineData(1.0, 0.0)]
    [InlineData(0.0, double.NegativeInfinity)]
    [InlineData(double.PositiveInfinity, double.PositiveInfinity)]
    public void Log_handles_special_values(double input, double expected) =>
        Assert.Equal(expected, DeterministicMath.Log(input));

    [Fact]
    public void Log_of_negative_is_nan() => Assert.True(double.IsNaN(DeterministicMath.Log(-1)));

    [Fact]
    public void Log_is_within_one_ulp_of_platform_log()
    {
        var rng = new Pcg32(99, 3);
        for (int i = 0; i < 200_000; i++)
        {
            // Cover the sampling range (0, 1], large magnitudes, subnormals, and values near 1
            // where the small-|f| branch is taken.
            double x = (i % 4) switch
            {
                0 => rng.NextDoubleExclusiveZero(),
                1 => rng.NextDoubleExclusiveZero() * 1e300,
                2 => rng.NextDoubleExclusiveZero() * 1e-310,
                _ => 1.0 + ((rng.NextDouble() - 0.5) * 1e-7),
            };

            double actual = DeterministicMath.Log(x);
            double expected = Math.Log(x);
            long ulps = Math.Abs(BitConverter.DoubleToInt64Bits(actual) - BitConverter.DoubleToInt64Bits(expected));
            Assert.True(ulps <= 1, $"log({x:R}) = {actual:R}, platform {expected:R} ({ulps} ulps)");
        }
    }
}
