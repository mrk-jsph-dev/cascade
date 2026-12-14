namespace Cascade.Model;

/// <summary>Settings of a message broker.</summary>
public sealed record BrokerSpec
{
    /// <summary>Delivery guarantee.</summary>
    public required BrokerDelivery Delivery { get; init; }

    /// <summary>Ordering guarantee.</summary>
    public required BrokerOrdering Ordering { get; init; }

    /// <summary>Queues and topics.</summary>
    public required IReadOnlyList<Channel> Channels { get; init; }
}
