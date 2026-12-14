namespace Cascade.Simulation.Benchmarks;

/// <summary>Lifecycle state of a sliced simulation run.</summary>
public enum RunStatus
{
    /// <summary>Events remain within the simulated duration; call the slice method again.</summary>
    Running,

    /// <summary>No pending event falls within the simulated duration.</summary>
    Completed,

    /// <summary>The processed-event budget was exhausted before the duration elapsed.</summary>
    EventLimitReached,

    /// <summary>Scheduling failed because the pending-event set reached its bound.</summary>
    PendingLimitReached,
}
