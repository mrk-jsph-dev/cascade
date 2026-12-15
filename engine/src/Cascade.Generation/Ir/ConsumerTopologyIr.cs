namespace Cascade.Generation.Ir;

/// <summary>A quorum queue a consumer reads, bound to its channel's exchange, with dead-lettering.</summary>
internal sealed record ConsumerTopologyIr
{
    public required string Field { get; init; }
    public required string Exchange { get; init; }
    public required string ExchangeType { get; init; }
    public required string RoutingKey { get; init; }
    public required string Queue { get; init; }

    /// <summary>
    /// x-delivery-limit: redeliveries allowed after the first attempt. RabbitMQ dead-letters or drops a
    /// message once it has been returned more times than this, so it is the model's maxDeliveries − 1.
    /// </summary>
    public required int DeliveryLimit { get; init; }

    public required bool DeadLetter { get; init; }
    public required string DeadLetterExchange { get; init; }
    public required string DeadLetterQueue { get; init; }
    public required int Prefetch { get; init; }

    /// <summary>x-max-length: the channel capacity.</summary>
    public required int MaxLength { get; init; }

    /// <summary>x-overflow: reject-publish (publishers see a nack) or drop-head (the oldest message is dead-lettered or dropped).</summary>
    public required string Overflow { get; init; }
    public required string BrokerSlug { get; init; }
}
