using System.Globalization;
using Cascade.Simulation.Benchmarks;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Tests;

public class PipelineBenchmarkTests
{
    // Reference fingerprint for the default scenario (seed 42, 500k events). The browser test
    // asserts the same value, so any change here is a cross-runtime determinism break.
    private const string DefaultScenarioFingerprint = "d47c8a8506eef9f4";

    private static readonly PipelineBenchmarkScenario Small = new()
    {
        Seed = 42,
        DurationMicros = 20_000_000,
        ArrivalsPerSecond = 400,
        MaxEvents = 200_000,
    };

    [Fact]
    public void Default_scenario_matches_reference_fingerprint()
    {
        PipelineBenchmark benchmark = RunToEnd(new PipelineBenchmarkScenario(), 10_000);

        Assert.Equal(RunStatus.EventLimitReached, benchmark.Status);
        Assert.Equal(DefaultScenarioFingerprint, benchmark.Log.Fingerprint.ToString("x16", CultureInfo.InvariantCulture));
    }

    [Fact]
    public void Different_seed_produces_different_fingerprint()
    {
        PipelineBenchmark first = RunToEnd(Small, 10_000);
        PipelineBenchmark second = RunToEnd(Small with { Seed = 43 }, 10_000);

        Assert.NotEqual(first.Log.Fingerprint, second.Log.Fingerprint);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(7)]
    [InlineData(1_000_000)]
    public void Slice_size_does_not_change_results(int sliceSize)
    {
        PipelineBenchmark reference = RunToEnd(Small, 10_000);
        PipelineBenchmark sliced = RunToEnd(Small, sliceSize);

        Assert.Equal(reference.Log.Fingerprint, sliced.Log.Fingerprint);
    }

    [Fact]
    public void Every_request_terminates_at_most_once()
    {
        PipelineBenchmark benchmark = RunToEnd(Small, 10_000);
        var terminated = new HashSet<int>();
        int received = 0;
        for (int i = 0; i < benchmark.Log.Count; i++)
        {
            SimEventRecord record = benchmark.Log[i];
            if (record.Node != PipelineBenchmark.ServiceNode)
            {
                continue;
            }

            if (record.Kind == EventKind.RequestReceived)
            {
                received++;
            }
            else if (record.Kind is EventKind.Rejected or EventKind.ProcessingCompleted or EventKind.ProcessingFailed)
            {
                Assert.True(terminated.Add(record.Correlation), "request terminated twice");
            }
        }

        // Requests still in service or queued when the window closes have no terminal event.
        Assert.True(received > 7_000);
        Assert.InRange(terminated.Count, received - 50, received);
    }

    [Fact]
    public void Event_limit_stops_the_run()
    {
        PipelineBenchmark benchmark = RunToEnd(Small with { MaxEvents = 1_000 }, 300);

        Assert.Equal(RunStatus.EventLimitReached, benchmark.Status);
        Assert.Equal(1_000, benchmark.ProcessedEvents);
    }

    [Fact]
    public void Drained_batches_cover_every_record_exactly_once()
    {
        var benchmark = new PipelineBenchmark(Small);
        long bytes = 0;
        while (benchmark.RunSlice(5_000) == RunStatus.Running)
        {
            bytes += benchmark.Log.DrainBatch().Length;
        }

        bytes += benchmark.Log.DrainBatch().Length;
        Assert.Equal((long)benchmark.Log.Count * EventLog.RecordSize, bytes);
        Assert.Equal(0, benchmark.Log.PendingCount);
    }

    [Fact]
    public void Invalid_probability_is_rejected() =>
        Assert.Throws<ArgumentOutOfRangeException>(() => new PipelineBenchmark(Small with { ServiceFailureProbability = double.NaN }));

    private static PipelineBenchmark RunToEnd(PipelineBenchmarkScenario scenario, int sliceSize)
    {
        var benchmark = new PipelineBenchmark(scenario);
        while (benchmark.RunSlice(sliceSize) == RunStatus.Running)
        {
        }

        return benchmark;
    }
}
