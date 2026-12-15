namespace Cascade.Simulation.Runtime;

/// <summary>Totals of a finished (or stopped) run, serialized as camel-case JSON by the hosts.</summary>
public sealed record SimulationSummary
{
    /// <summary>Final <see cref="Kernel.RunStatus"/> name.</summary>
    public required string Status { get; init; }

    /// <summary>Simulated scenario.</summary>
    public required string ScenarioId { get; init; }

    /// <summary>Scenario seed.</summary>
    public required uint Seed { get; init; }

    /// <summary>Scenario length in virtual microseconds.</summary>
    public required long DurationMicros { get; init; }

    /// <summary>Virtual time reached.</summary>
    public required long VirtualTimeMicros { get; init; }

    /// <summary>Kernel events handled.</summary>
    public required long ProcessedEvents { get; init; }

    /// <summary>Records written to the event log.</summary>
    public required long LoggedEvents { get; init; }

    /// <summary>Event-log fingerprint, 16 hex digits.</summary>
    public required string Fingerprint { get; init; }

    /// <summary>Metric-row fingerprint, 16 hex digits.</summary>
    public required string MetricsFingerprint { get; init; }

    /// <summary>End-to-end client requests.</summary>
    public required RequestTotals Requests { get; init; }

    /// <summary>Broker traffic.</summary>
    public required MessageTotals Messages { get; init; }

    /// <summary>Calls, retries and circuit breakers.</summary>
    public required ResilienceTotals Resilience { get; init; }

    /// <summary>Per-component totals, in document order.</summary>
    public required IReadOnlyList<NodeTotals> Nodes { get; init; }
}
