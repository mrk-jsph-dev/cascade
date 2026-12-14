namespace Cascade.Model;

/// <summary>The hosting service chosen for one node.</summary>
public sealed record ServiceMapping
{
    /// <summary>Node id.</summary>
    public required string NodeId { get; init; }

    /// <summary>Catalog mapping key.</summary>
    public required string MappingId { get; init; }
}
