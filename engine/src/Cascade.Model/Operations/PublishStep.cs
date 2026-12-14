namespace Cascade.Model;

/// <summary>Publishes a message over a publish edge.</summary>
public sealed record PublishStep : OperationStep
{
    /// <summary>Contract of the message payload.</summary>
    public required string ContractId { get; init; }

    /// <summary>How the message leaves the operation.</summary>
    public required PublishDelivery Delivery { get; init; }
}
