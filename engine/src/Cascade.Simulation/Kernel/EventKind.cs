namespace Cascade.Simulation.Kernel;

/// <summary>
/// Observable event types written to the <see cref="EventLog"/>. The numeric values are part
/// of the binary batch format read by the web client and of the run fingerprint, so existing
/// values must never be renumbered; new kinds get new values.
/// </summary>
/// <remarks>
/// Each member documents how it uses the record's node, edge, value and detail fields. Node and
/// edge are indices into the document's node and edge arrays; failure reasons are
/// <c>FailureReason</c> values.
/// </remarks>
public enum EventKind : byte
{
    /// <summary>A request or message arrived at a component. Value: operation index or -1; detail: unused.</summary>
    RequestReceived = 1,

    /// <summary>A worker began processing. Value: operation index; detail: replica.</summary>
    ProcessingStarted = 2,

    /// <summary>Processing finished successfully. Value: operation index; detail: time since arrival (µs).</summary>
    ProcessingCompleted = 3,

    /// <summary>Processing finished with a failure. Value: operation index; detail: failure reason.</summary>
    ProcessingFailed = 4,

    /// <summary>A component refused work without processing it. Value: failure reason; detail: unused.</summary>
    Rejected = 5,

    /// <summary>The broker accepted a message. Node: publisher; edge: publish connection. Value: message id; detail: channel index.</summary>
    Published = 6,

    /// <summary>The broker stored a message for a subscription. Node: broker; edge: consume connection. Value: message id; detail: depth after.</summary>
    Enqueued = 7,

    /// <summary>A consumer received a message. Edge: consume connection. Value: message id; detail: delivery attempt.</summary>
    Consumed = 8,

    /// <summary>A consumer acknowledged a message. Edge: consume connection. Value: message id; detail: delivery attempt.</summary>
    Acked = 9,

    /// <summary>A consumer returned a message for redelivery. Edge: consume connection. Value: message id; detail: failure reason.</summary>
    Nacked = 10,

    /// <summary>A message exhausted its deliveries and moved to the dead-letter queue. Node: broker. Value: message id; detail: deliveries.</summary>
    DeadLettered = 11,

    /// <summary>An outbound call attempt began. Node: caller. Value: attempt (1-based); detail: unused.</summary>
    CallStarted = 12,

    /// <summary>A call attempt succeeded. Node: caller. Value: attempt; detail: attempt duration (µs).</summary>
    CallSucceeded = 13,

    /// <summary>A call attempt failed. Node: caller. Value: attempt; detail: failure reason.</summary>
    CallFailed = 14,

    /// <summary>A failed call will be retried. Node: caller. Value: next attempt; detail: backoff delay (µs).</summary>
    RetryScheduled = 15,

    /// <summary>A circuit breaker opened. Node: caller; edge: protected connection. Value: failures in window; detail: calls in window.</summary>
    BreakerOpened = 16,

    /// <summary>A circuit breaker's break elapsed and it lets a probe call through. Node: caller; edge: protected connection.</summary>
    BreakerHalfOpened = 17,

    /// <summary>A circuit breaker closed after a successful probe. Node: caller; edge: protected connection.</summary>
    BreakerClosed = 18,

    /// <summary>An injected fault became active. Node or edge: target. Value: fault index; detail: fault kind.</summary>
    FaultActivated = 19,

    /// <summary>An injected fault ended. Node or edge: target. Value: fault index; detail: fault kind.</summary>
    FaultRecovered = 20,

    /// <summary>A client received a successful response. Node: traffic source. Value: end-to-end latency (µs).</summary>
    RequestSucceeded = 21,

    /// <summary>A client received a failure or gave up. Node: traffic source. Value: end-to-end latency (µs); detail: failure reason.</summary>
    RequestFailed = 22,

    /// <summary>A message was written to the transactional outbox. Node: publisher; edge: publish connection. Value: message id.</summary>
    OutboxStored = 23,

    /// <summary>A cache lookup found the key. Node: cache; edge: cache connection.</summary>
    CacheHit = 24,

    /// <summary>A cache lookup missed. Node: cache; edge: cache connection.</summary>
    CacheMiss = 25,

    /// <summary>A request or message was lost. Value: failure reason; detail: message id or -1.</summary>
    Dropped = 26,

    /// <summary>A consumer without an inbox processed a message it had already processed. Value: message id; detail: delivery attempt.</summary>
    DuplicateProcessed = 27,

    /// <summary>A consumer's inbox recognized a redelivered message and acknowledged it unprocessed. Value: message id; detail: delivery attempt.</summary>
    DuplicateSkipped = 28,
}
