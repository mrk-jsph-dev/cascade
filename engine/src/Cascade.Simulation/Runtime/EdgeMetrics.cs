namespace Cascade.Simulation.Runtime;

/// <summary>Traffic over one connection in the current one-second bucket and the whole run.</summary>
internal sealed class EdgeMetrics
{
    /// <summary>Requests, queries or messages sent over the connection.</summary>
    public int Count { get; set; }

    public int Errors { get; set; }

    public long TotalCount { get; set; }

    public long TotalErrors { get; set; }

    public void Send()
    {
        Count++;
        TotalCount++;
    }

    public void Fail()
    {
        Errors++;
        TotalErrors++;
    }

    public void ResetBucket()
    {
        Count = 0;
        Errors = 0;
    }
}
