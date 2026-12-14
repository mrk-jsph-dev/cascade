namespace Cascade.Model;

/// <summary>A unit of work a service or worker performs, started by a trigger and made of ordered steps.</summary>
public sealed record Operation
{
    /// <summary>Operation id, unique within its node.</summary>
    public required string Id { get; init; }

    /// <summary>Code identifier of the operation.</summary>
    public required string Name { get; init; }

    /// <summary>What starts the operation.</summary>
    public required OperationTrigger Trigger { get; init; }

    /// <summary>Steps performed in order.</summary>
    public required IReadOnlyList<OperationStep> Steps { get; init; }
}
