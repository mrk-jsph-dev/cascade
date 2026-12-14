using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Tests;

public class Pcg32Tests
{
    [Fact]
    public void Matches_reference_pcg32_sequence_for_seed_42_stream_54()
    {
        // Output of pcg32_srandom_r(&rng, 42u, 54u) followed by pcg32_random_r in the PCG reference C library.
        var rng = new Pcg32(42, 54);
        uint[] expected = [0xa15c02b7, 0x7b47f409, 0xba1d3330, 0x83d2f293, 0xbfa4784b, 0xcbed606e];

        foreach (uint value in expected)
        {
            Assert.Equal(value, rng.NextUInt32());
        }
    }

    [Fact]
    public void Entity_streams_do_not_depend_on_creation_order()
    {
        var a1 = Pcg32.ForEntity(7, "node:a");
        var b1 = Pcg32.ForEntity(7, "node:b");
        var b2 = Pcg32.ForEntity(7, "node:b");
        var a2 = Pcg32.ForEntity(7, "node:a");

        Assert.Equal(a1.NextUInt32(), a2.NextUInt32());
        Assert.Equal(b1.NextUInt32(), b2.NextUInt32());
    }

    [Fact]
    public void NextDouble_stays_in_unit_interval()
    {
        var rng = new Pcg32(1, 1);
        for (int i = 0; i < 100_000; i++)
        {
            Assert.InRange(rng.NextDouble(), 0.0, 0.9999999999999999);
        }
    }

    [Theory]
    [InlineData(0.0)]
    [InlineData(1.0)]
    public void Degenerate_probabilities_do_not_consume_draws(double probability)
    {
        var used = new Pcg32(3, 3);
        var untouched = new Pcg32(3, 3);

        used.NextBernoulli(probability);

        Assert.Equal(untouched.NextUInt32(), used.NextUInt32());
    }
}
