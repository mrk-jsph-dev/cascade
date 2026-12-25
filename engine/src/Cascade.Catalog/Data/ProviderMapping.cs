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

    /// <summary>Languages the mapping is for; null when it hosts any container.</summary>
    public IReadOnlyList<string>? Languages { get; init; }

    /// <summary>Whether the service runs the component's container, so replica bounds and ingress apply.</summary>
    public bool Container { get; init; }

    /// <summary>Technology choices the service is not suggested for.</summary>
    public IReadOnlyList<string>? NotFor { get; init; }

    /// <summary>Messaging options that work with a broker service; null when the catalog does not limit them.</summary>
    public IReadOnlyList<string>? Clients { get; init; }

    /// <summary>The official page (HTTPS) the service was checked against.</summary>
    public string? Source { get; init; }

    /// <summary>Date (YYYY-MM-DD) of that check.</summary>
    public string? VerifiedOn { get; init; }

    /// <summary>Status and limits worth knowing before choosing the service.</summary>
    public string? Note { get; init; }
}
