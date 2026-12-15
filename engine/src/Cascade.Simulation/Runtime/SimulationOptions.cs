namespace Cascade.Simulation.Runtime;

/// <summary>Resource limits of a <see cref="SimulationRun"/>.</summary>
public sealed record SimulationOptions
{
    /// <summary>Highest event budget a caller may configure.</summary>
    public const long MaxEventsHardCap = 20_000_000;

    /// <summary>Highest pending-event bound a caller may configure.</summary>
    public const int MaxPendingEventsHardCap = 4_000_000;

    /// <summary>Kernel events handled before the run stops with <c>EventLimitReached</c>.</summary>
    public long MaxEvents { get; init; } = 2_000_000;

    /// <summary>Simultaneously scheduled events before the run stops with <c>PendingLimitReached</c>.</summary>
    public int MaxPendingEvents { get; init; } = 1_000_000;

    /// <summary>
    /// A slice ends early once this many bytes of events and metric rows are waiting to be drained.
    /// Hosts that drain after every slice use it to bound memory; the results do not depend on it.
    /// </summary>
    public long SliceOutputLimitBytes { get; init; } = long.MaxValue;

    /// <summary>Throws when a limit is outside its allowed range.</summary>
    public void Validate()
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(MaxEvents, 1, nameof(MaxEvents));
        ArgumentOutOfRangeException.ThrowIfGreaterThan(MaxEvents, MaxEventsHardCap, nameof(MaxEvents));
        ArgumentOutOfRangeException.ThrowIfLessThan(MaxPendingEvents, 1024, nameof(MaxPendingEvents));
        ArgumentOutOfRangeException.ThrowIfGreaterThan(MaxPendingEvents, MaxPendingEventsHardCap, nameof(MaxPendingEvents));
        ArgumentOutOfRangeException.ThrowIfLessThan(SliceOutputLimitBytes, 1, nameof(SliceOutputLimitBytes));
    }
}
