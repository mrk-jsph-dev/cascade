namespace Cascade.Model;

/// <summary>Reads from or writes to a database over a persistence edge.</summary>
public sealed record QueryStep : OperationStep
{
    /// <summary>Read or write.</summary>
    public required QueryMode Mode { get; init; }
}
