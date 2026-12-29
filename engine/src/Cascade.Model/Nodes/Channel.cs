namespace Cascade.Model;

/// <summary>A queue or topic on a broker.</summary>
public sealed record Channel
{
    /// <summary>Channel id, unique within its broker.</summary>
    public required string Id { get; init; }

    /// <summary>Channel name, for example orders.placed.</summary>
    public required string Name { get; init; }

    /// <summary>Queue or topic.</summary>
    public required ChannelType Type { get; init; }

    /// <summary>Messages the channel holds before overflowing; kept from older documents.</summary>
    public int? Capacity { get; init; }

    /// <summary>Behavior when full; kept from older documents.</summary>
    public ChannelOverflow? Overflow { get; init; }

    /// <summary>Delivery attempts before a message is dead-lettered or dropped.</summary>
    public required int MaxDeliveries { get; init; }

    /// <summary>Whether exhausted messages move to a dead-letter channel.</summary>
    public required bool DeadLetter { get; init; }
}
