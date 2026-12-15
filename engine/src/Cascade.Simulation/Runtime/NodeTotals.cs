namespace Cascade.Simulation.Runtime;

/// <summary>Totals of one component over the whole run.</summary>
public sealed record NodeTotals
{
    /// <summary>Index in the document's node array.</summary>
    public required int Index { get; init; }

    /// <summary>Node id.</summary>
    public required string Id { get; init; }

    /// <summary>Requests, messages or queries received.</summary>
    public required long Arrivals { get; init; }

    /// <summary>Completed successfully.</summary>
    public required long Completions { get; init; }

    /// <summary>Failed, including rejections.</summary>
    public required long Errors { get; init; }

    /// <summary>Refused without processing.</summary>
    public required long Rejected { get; init; }

    /// <summary>Median latency of completions, µs.</summary>
    public required long P50Micros { get; init; }

    /// <summary>95th-percentile latency of completions, µs.</summary>
    public required long P95Micros { get; init; }

    /// <summary>99th-percentile latency of completions, µs.</summary>
    public required long P99Micros { get; init; }
}
