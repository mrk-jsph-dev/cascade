using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Tests;

public class FutureEventListTests
{
    [Fact]
    public void Equal_times_dequeue_in_scheduling_order()
    {
        var events = new FutureEventList<int>(2, 100);
        for (int i = 0; i < 50; i++)
        {
            Assert.True(events.TryEnqueue(10, i));
        }

        for (int i = 0; i < 50; i++)
        {
            Assert.True(events.TryDequeue(out long time, out int payload));
            Assert.Equal(10, time);
            Assert.Equal(i, payload);
        }
    }

    [Fact]
    public void Dequeues_in_time_then_sequence_order_for_random_input()
    {
        var rng = new Pcg32(5, 5);
        var events = new FutureEventList<int>(4, 10_000);
        var expected = new List<(long Time, int Sequence)>();
        for (int i = 0; i < 5_000; i++)
        {
            long time = rng.NextUInt32() % 100;
            events.TryEnqueue(time, i);
            expected.Add((time, i));
        }

        expected.Sort((a, b) => a.Time != b.Time ? a.Time.CompareTo(b.Time) : a.Sequence.CompareTo(b.Sequence));
        foreach (var (time, sequence) in expected)
        {
            Assert.True(events.TryDequeue(out long actualTime, out int actualSequence));
            Assert.Equal(time, actualTime);
            Assert.Equal(sequence, actualSequence);
        }

        Assert.True(events.IsEmpty);
    }

    [Fact]
    public void Rejects_enqueue_beyond_bound()
    {
        var events = new FutureEventList<int>(1, 2);
        Assert.True(events.TryEnqueue(1, 1));
        Assert.True(events.TryEnqueue(1, 2));
        Assert.False(events.TryEnqueue(1, 3));
        Assert.Equal(2, events.Count);
    }
}
