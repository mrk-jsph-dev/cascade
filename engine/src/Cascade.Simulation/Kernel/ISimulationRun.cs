namespace Cascade.Simulation.Kernel;

/// <summary>
/// A run that a host advances in slices. Hosts call <see cref="RunSlice"/> repeatedly, draining
/// <see cref="Log"/> between calls; the event stream is identical for any slice size.
/// </summary>
public interface ISimulationRun
{
    /// <summary>Observable events produced so far.</summary>
    EventLog Log { get; }

    /// <summary>Current lifecycle state.</summary>
    RunStatus Status { get; }

    /// <summary>Kernel events handled so far.</summary>
    long ProcessedEvents { get; }

    /// <summary>Virtual time of the most recently handled event, in microseconds.</summary>
    long VirtualTimeMicros { get; }

    /// <summary>Handles at most <paramref name="maxEvents"/> kernel events and returns.</summary>
    /// <param name="maxEvents">Upper bound on events handled in this call.</param>
    /// <returns>The status after the slice.</returns>
    RunStatus RunSlice(int maxEvents);
}
