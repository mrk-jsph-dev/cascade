namespace Cascade.Model;

/// <summary>Calls the target of an http edge.</summary>
public sealed record CallStep : OperationStep
{
    /// <summary>
    /// Called operation when the target is a service; absent for external APIs, which have no
    /// modelled operations.
    /// </summary>
    public string? OperationId { get; init; }
}
