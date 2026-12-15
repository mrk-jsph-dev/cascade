namespace Cascade.Simulation.Runtime;

/// <summary>What happened to published messages.</summary>
public sealed record MessageTotals
{
    /// <summary>Messages accepted by brokers.</summary>
    public required long Published { get; init; }

    /// <summary>Deliveries to consumers, including redeliveries.</summary>
    public required long Delivered { get; init; }

    /// <summary>Deliveries acknowledged.</summary>
    public required long Acked { get; init; }

    /// <summary>Deliveries returned for redelivery or given up on.</summary>
    public required long Nacked { get; init; }

    /// <summary>Messages moved to a dead-letter queue.</summary>
    public required long DeadLettered { get; init; }

    /// <summary>Messages lost (overflow, network loss, or deliveries exhausted without a dead-letter queue).</summary>
    public required long Dropped { get; init; }

    /// <summary>Redelivered messages processed a second time by consumers without an inbox.</summary>
    public required long DuplicatesProcessed { get; init; }

    /// <summary>Redelivered messages an inbox recognized and skipped.</summary>
    public required long DuplicatesSkipped { get; init; }

    /// <summary>Messages written to transactional outboxes.</summary>
    public required long OutboxStored { get; init; }

    /// <summary>Outbox messages not yet published when the run ended.</summary>
    public required long OutboxPending { get; init; }
}
