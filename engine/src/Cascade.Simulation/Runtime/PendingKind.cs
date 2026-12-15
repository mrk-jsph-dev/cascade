namespace Cascade.Simulation.Runtime;

/// <summary>Kernel event types of a <see cref="SimulationRun"/>.</summary>
internal enum PendingKind : byte
{
    /// <summary>Index: traffic profile.</summary>
    Arrival,

    /// <summary>Index: fault.</summary>
    FaultStart,

    /// <summary>Index: fault.</summary>
    FaultEnd,

    /// <summary>Target: call; token: attempt. The request reaches the connection's target.</summary>
    RequestArrive,

    /// <summary>Target: call; token: attempt; index: failure reason. The response reaches the caller.</summary>
    ResponseArrive,

    /// <summary>Target: call; token: attempt.</summary>
    AttemptTimeout,

    /// <summary>Target: call.</summary>
    RetryDue,

    /// <summary>Target: invocation. Its processing time has elapsed.</summary>
    WorkDone,

    /// <summary>Target: call; token: attempt; index: server epoch. A database, cache or external API finished a request.</summary>
    ServeDone,

    /// <summary>Target: gateway exchange. The gateway's own latency has elapsed.</summary>
    GatewayForward,

    /// <summary>Target: delivery. A published message became visible to consumers.</summary>
    MessageVisible,

    /// <summary>Target: delivery. A dispatched message reached its consumer.</summary>
    DeliveryArrive,

    /// <summary>Index: edge; token: breaker generation.</summary>
    BreakerProbe,

    /// <summary>Index: node.</summary>
    OutboxPoll,
}
