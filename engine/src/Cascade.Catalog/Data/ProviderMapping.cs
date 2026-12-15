namespace Cascade.Catalog.Data;

/// <summary>The hosting service a deployment target uses for one kind of node.</summary>
public sealed record ProviderMapping
{
    /// <summary>Node semantics: a kind, optionally qualified by family, for example database:postgresql.</summary>
    public required string Semantics { get; init; }

    /// <summary>Mapping key, recorded in deployment service mappings.</summary>
    public required string MappingId { get; init; }

    /// <summary>Display name of the hosting service.</summary>
    public required string Label { get; init; }
}
