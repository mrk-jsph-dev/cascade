namespace Cascade.Simulation.Runtime;

/// <summary>One execution of an operation on a service or worker replica.</summary>
internal sealed class Invocation
{
    public required NodeState Node { get; init; }

    public required OperationPlan Operation { get; init; }

    public required int Correlation { get; init; }

    public required long ReceivedAt { get; init; }

    /// <summary>The HTTP request being served, if HTTP triggered it.</summary>
    public Call? Inbound { get; init; }

    public int InboundToken { get; init; }

    /// <summary>The message being handled, if a message triggered it.</summary>
    public Delivery? Message { get; init; }

    public int Replica { get; set; } = -1;

    public int Step { get; set; }

    /// <summary>Position in the component's active list while it holds a worker, else -1.</summary>
    public int ActiveSlot { get; set; } = -1;

    /// <summary>Set when the component crashes; pending work for an aborted invocation is discarded.</summary>
    public bool Aborted { get; set; }
}
