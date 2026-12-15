using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Benchmarks;

/// <summary>Result of a complete benchmark run, serialized as JSON by the hosts.</summary>
/// <param name="Status">Final <see cref="RunStatus"/> name.</param>
/// <param name="ProcessedEvents">Kernel events dequeued and handled.</param>
/// <param name="LoggedEvents">Observable records appended to the event log.</param>
/// <param name="VirtualTimeMicros">Virtual time of the last handled event.</param>
/// <param name="Fingerprint">Event-log fingerprint as 16 lowercase hex digits.</param>
/// <param name="WallMilliseconds">Elapsed wall-clock time.</param>
/// <param name="EventsPerSecond">Processed events per wall-clock second.</param>
public sealed record BenchmarkRunSummary(
    string Status,
    long ProcessedEvents,
    int LoggedEvents,
    long VirtualTimeMicros,
    string Fingerprint,
    double WallMilliseconds,
    double EventsPerSecond);
