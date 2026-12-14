namespace Cascade.Model;

/// <summary>
/// Data shape exchanged between components. Serialized as camelCase JSON; carries no business
/// rules.
/// </summary>
public sealed record Contract
{
    /// <summary>Contract id.</summary>
    public required string Id { get; init; }

    /// <summary>Code identifier of the contract type.</summary>
    public required string Name { get; init; }

    /// <summary>Role of the contract.</summary>
    public required ContractKind Kind { get; init; }

    /// <summary>Contract version, starting at 1.</summary>
    public required int Version { get; init; }

    /// <summary>Fields in declaration order.</summary>
    public required IReadOnlyList<ContractField> Fields { get; init; }
}
