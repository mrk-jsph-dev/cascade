namespace Cascade.Catalog.Data;

/// <summary>Deployment targets and how provider-neutral nodes map onto their services.</summary>
public sealed record ProviderCatalog
{
    /// <summary>Editor hint naming the JSON Schema of the file; ignored by the engine.</summary>
    [System.Text.Json.Serialization.JsonPropertyName("$schema")]
    public string? Schema { get; init; }

    /// <summary>Catalog version; matches <see cref="DependencyCatalog.CatalogVersion"/>.</summary>
    public required string CatalogVersion { get; init; }

    /// <summary>Date the mappings were reviewed, ISO 8601.</summary>
    public required string SnapshotDate { get; init; }

    /// <summary>Deployment targets.</summary>
    public required IReadOnlyList<DeploymentTargetEntry> Targets { get; init; }

    /// <summary>The cloud service with this id, or null.</summary>
    public CloudServiceEntry? FindService(string? id) =>
        Targets.SelectMany(t => t.Services ?? []).FirstOrDefault(s => string.Equals(s.Id, id, StringComparison.Ordinal));

    /// <summary>Finds a target by key.</summary>
    public DeploymentTargetEntry? FindTarget(string id) =>
        Targets.FirstOrDefault(t => string.Equals(t.Id, id, StringComparison.Ordinal));
}
