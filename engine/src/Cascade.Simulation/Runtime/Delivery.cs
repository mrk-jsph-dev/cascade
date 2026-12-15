namespace Cascade.Simulation.Runtime;

/// <summary>A message held for one subscription, with its delivery count.</summary>
internal sealed class Delivery
{
    public required int MessageId { get; init; }

    public required int Correlation { get; init; }

    public required Subscription Subscription { get; init; }

    /// <summary>Delivery attempts so far, counting the current one.</summary>
    public int Attempt { get; set; } = 1;

    public ConsumerBinding? Consumer { get; set; }

    public int Replica { get; set; } = -1;

    /// <summary>The consumer's epoch when a worker was reserved; a crash in between invalidates it.</summary>
    public int ConsumerEpoch { get; set; }
}
