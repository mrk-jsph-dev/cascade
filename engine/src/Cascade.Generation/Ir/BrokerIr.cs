namespace Cascade.Generation.Ir;

/// <summary>A RabbitMQ container serving a broker node.</summary>
internal sealed record BrokerIr
{
    public required string NodeId { get; init; }
    public required string Slug { get; init; }
    public required string Title { get; init; }

    /// <summary>Key under ConnectionStrings, for example MessageBroker.</summary>
    public required string ConnectionName { get; init; }

    public required int AmqpHostPort { get; init; }
    public required int ManagementHostPort { get; init; }
}
