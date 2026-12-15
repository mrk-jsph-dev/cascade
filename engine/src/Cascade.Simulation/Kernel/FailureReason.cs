namespace Cascade.Simulation.Kernel;

/// <summary>
/// Why a request, call or message failed. Stored in event records, so the numeric values are part
/// of the binary batch format; new reasons get new values.
/// </summary>
public enum FailureReason
{
    /// <summary>No failure.</summary>
    None = 0,

    /// <summary>The component returned an error (sampled error probability or an error-rate fault).</summary>
    Error = 1,

    /// <summary>No response arrived within the timeout.</summary>
    Timeout = 2,

    /// <summary>The component was down (crashed), so the connection was refused.</summary>
    Unavailable = 3,

    /// <summary>Every worker was busy and the waiting queue was full (HTTP 503).</summary>
    QueueFull = 4,

    /// <summary>A rate limit refused the request (HTTP 429).</summary>
    RateLimited = 5,

    /// <summary>The caller's circuit breaker was open, so the call was not attempted.</summary>
    CircuitOpen = 6,

    /// <summary>A step of the operation failed after its retries.</summary>
    Downstream = 7,

    /// <summary>A gateway had no route to the requested operation (HTTP 404).</summary>
    NoRoute = 8,

    /// <summary>A broker channel was full and its overflow policy rejects new messages.</summary>
    ChannelFull = 9,

    /// <summary>A full channel discarded its oldest message to make room.</summary>
    Overflow = 10,

    /// <summary>The network lost the request or message (partition or drop probability).</summary>
    NetworkLoss = 11,

    /// <summary>A message failed on every allowed delivery and the channel has no dead-letter queue.</summary>
    MaxDeliveries = 12,
}
