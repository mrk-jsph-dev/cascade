namespace Cascade.Model;

/// <summary>A message delivered over a consume edge.</summary>
public sealed record MessageTrigger : OperationTrigger
{
    /// <summary>Consume edge that delivers the message.</summary>
    public required string EdgeId { get; init; }

    /// <summary>Contract of the message payload.</summary>
    public required string ContractId { get; init; }
}
