namespace Cascade.Catalog.Data;

/// <summary>The practices a pipeline step can name, without the terms of any one platform.</summary>
public sealed record PipelineCatalog
{
    /// <summary>Catalog version; matches <see cref="DependencyCatalog.CatalogVersion"/>.</summary>
    public required string CatalogVersion { get; init; }

    /// <summary>Date the practices were reviewed, ISO 8601.</summary>
    public required string SnapshotDate { get; init; }

    /// <summary>The platforms offered by name, in order.</summary>
    public required IReadOnlyList<PipelinePlatformEntry> Platforms { get; init; }

    /// <summary>Headings of the palette, in order.</summary>
    public required IReadOnlyList<PipelinePracticeGroup> Groups { get; init; }

    /// <summary>The practices, in palette order.</summary>
    public required IReadOnlyList<PipelinePractice> Practices { get; init; }

    /// <summary>The practice with this id, or null.</summary>
    public PipelinePractice? Find(string? id) => Practices.FirstOrDefault(p => string.Equals(p.Id, id, StringComparison.Ordinal));
}
