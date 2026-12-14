namespace Cascade.Simulation.Kernel;

/// <summary>
/// Observable event types written to the <see cref="EventLog"/>. The numeric values are part
/// of the binary batch format read by the web client and of the run fingerprint, so existing
/// values must never be renumbered; new kinds get new values.
/// </summary>
public enum EventKind : byte
{
    /// <summary>A request arrived at a component.</summary>
    RequestReceived = 1,

    /// <summary>A worker began processing a request.</summary>
    ProcessingStarted = 2,

    /// <summary>Processing finished successfully.</summary>
    ProcessingCompleted = 3,

    /// <summary>Processing finished with a failure.</summary>
    ProcessingFailed = 4,

    /// <summary>A request was refused because the component's queue was full.</summary>
    Rejected = 5,

    /// <summary>A producer handed a message to the broker.</summary>
    Published = 6,

    /// <summary>The broker appended a message to a channel queue.</summary>
    Enqueued = 7,

    /// <summary>A consumer took a message from a channel queue.</summary>
    Consumed = 8,

    /// <summary>A consumer acknowledged a message; the broker discards it.</summary>
    Acked = 9,

    /// <summary>A consumer rejected a message; the broker may redeliver it.</summary>
    Nacked = 10,

    /// <summary>A message exhausted its delivery attempts and moved to the dead-letter queue.</summary>
    DeadLettered = 11,
}
