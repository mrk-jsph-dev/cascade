namespace Cascade.Simulation.Runtime;

/// <summary>Counters and gauges of one component (or of all clients) for the current one-second bucket and the whole run.</summary>
internal sealed class NodeMetrics
{
    public LatencyHistogram BucketLatency { get; } = new();

    public LatencyHistogram TotalLatency { get; } = new();

    /// <summary>Work waiting for a worker or connection.</summary>
    public TimeWeightedGauge Queue { get; } = new();

    /// <summary>Workers or connections in use.</summary>
    public TimeWeightedGauge Busy { get; } = new();

    public int Arrivals { get; set; }

    public int Completions { get; set; }

    public int Errors { get; set; }

    public int Rejected { get; set; }

    public long TotalArrivals { get; set; }

    public long TotalCompletions { get; set; }

    public long TotalErrors { get; set; }

    public long TotalRejected { get; set; }

    /// <summary>Workers or connections available while the component is up.</summary>
    public int Capacity { get; set; }

    public int InFlight { get; set; }

    public void Arrive()
    {
        Arrivals++;
        TotalArrivals++;
    }

    public void Complete(long latencyMicros)
    {
        Completions++;
        TotalCompletions++;
        BucketLatency.Record(latencyMicros);
        TotalLatency.Record(latencyMicros);
    }

    public void Fail()
    {
        Errors++;
        TotalErrors++;
    }

    public void Reject()
    {
        Rejected++;
        TotalRejected++;
        Fail();
    }

    public void ResetBucket()
    {
        Arrivals = 0;
        Completions = 0;
        Errors = 0;
        Rejected = 0;
        BucketLatency.Clear();
    }
}
