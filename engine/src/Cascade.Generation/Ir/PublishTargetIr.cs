namespace Cascade.Generation.Ir;

/// <summary>An exchange a project publishes to, declared from a broker channel.</summary>
internal sealed record PublishTargetIr
{
    /// <summary>Static field name in the project's Topology class.</summary>
    public required string Field { get; init; }

    public required string Exchange { get; init; }

    /// <summary>RabbitMQ exchange type: fanout for topics, direct for queues.</summary>
    public required string ExchangeType { get; init; }

    public required string RoutingKey { get; init; }
    public required string BrokerSlug { get; init; }
}
