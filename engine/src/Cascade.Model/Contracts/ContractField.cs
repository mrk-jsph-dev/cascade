namespace Cascade.Model;

/// <summary>One field of a contract.</summary>
public sealed record ContractField
{
    /// <summary>Code identifier of the field.</summary>
    public required string Name { get; init; }

    /// <summary>Field type.</summary>
    public required FieldType Type { get; init; }

    /// <summary>Referenced contract when the type is Ref.</summary>
    public string? RefContractId { get; init; }

    /// <summary>Whether the field holds a list of values.</summary>
    public required bool List { get; init; }

    /// <summary>Whether the field must be present.</summary>
    public required bool Required { get; init; }
}
