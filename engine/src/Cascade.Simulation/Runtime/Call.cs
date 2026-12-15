using Cascade.Model;

namespace Cascade.Simulation.Runtime;

/// <summary>
/// An outbound interaction over one connection: an HTTP request, a database query, a cache access
/// or a publish. A call makes one or more attempts; each attempt gets a new <see cref="Token"/>,
/// and responses or timeouts carrying an older token are ignored.
/// </summary>
internal sealed class Call
{
    public required CallKind Kind { get; init; }

    public required int Edge { get; init; }

    /// <summary>Who is waiting: an <see cref="Invocation"/>, <see cref="ClientRequest"/>, <see cref="GatewayExchange"/> or <see cref="OutboxEntry"/>.</summary>
    public required object Owner { get; init; }

    /// <summary>Component that makes the call.</summary>
    public required int Caller { get; init; }

    public required int Correlation { get; init; }

    /// <summary>Per-attempt timeout in microseconds.</summary>
    public required long TimeoutMicros { get; init; }

    /// <summary>Service the HTTP request is ultimately for (gateways route towards it), or -1.</summary>
    public int Destination { get; init; } = -1;

    /// <summary>Operation index at <see cref="Destination"/>, or -1.</summary>
    public int Operation { get; init; } = -1;

    public bool Write { get; init; }

    public int MessageId { get; init; } = -1;

    public RetryPolicy? Retry { get; init; }

    public CircuitBreaker? Breaker { get; init; }

    /// <summary>False for client requests, whose outcome is logged as RequestSucceeded/RequestFailed instead.</summary>
    public bool LogAttempts { get; init; } = true;

    public int Attempt { get; set; }

    public int Token { get; set; }

    public bool Awaiting { get; set; }

    public long AttemptStartedAt { get; set; }

    public bool CacheHit { get; set; }

    /// <summary>When the serving component received the current attempt; its service time is measured from here.</summary>
    public long ServedFrom { get; set; }
}
