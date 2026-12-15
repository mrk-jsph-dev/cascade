namespace Cascade.Simulation.Runtime;

/// <summary>A consume connection: which component handles a subscription's messages, with which operation.</summary>
internal sealed class ConsumerBinding
{
    public required int Edge { get; init; }

    public required NodeState Node { get; init; }

    public required OperationPlan? Operation { get; init; }

    public required bool Inbox { get; init; }

    public required Subscription Subscription { get; init; }

    /// <summary>Messages whose handler committed its effects (a database write or a completed run).</summary>
    public BitSet Processed { get; } = new();
}
