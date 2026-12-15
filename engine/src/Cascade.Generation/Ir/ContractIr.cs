namespace Cascade.Generation.Ir;

/// <summary>A contract rendered as a record in the solution's Contracts project.</summary>
internal sealed record ContractIr
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required string Kind { get; init; }
    public required int Version { get; init; }
    public required IReadOnlyList<ContractFieldIr> Fields { get; init; }

    /// <summary>First required Guid field; samples set it to the operation's resource id.</summary>
    public ContractFieldIr? IdentityField => Fields.FirstOrDefault(f => f.IsIdentity);
}
