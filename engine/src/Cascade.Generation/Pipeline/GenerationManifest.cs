namespace Cascade.Generation.Pipeline;

/// <summary>
/// Describes a generated solution: generator and catalog versions, the profile of each project,
/// pinned packages, every file with its template and nodes, and adjustments. Written into the
/// archive as cascade.manifest.json; the file list excludes the manifest itself.
/// </summary>
public sealed record GenerationManifest
{
    /// <summary>Always "cascade.manifest".</summary>
    public string Format { get; init; } = "cascade.manifest";

    /// <summary>Manifest format version.</summary>
    public int ManifestVersion { get; init; } = 1;

    /// <summary>Engine version that generated the files.</summary>
    public required string GeneratorVersion { get; init; }

    /// <summary>Dependency catalog version.</summary>
    public required string CatalogVersion { get; init; }

    /// <summary>Date of the catalog's advisory data.</summary>
    public required string AdvisorySnapshotDate { get; init; }

    /// <summary>Target framework.</summary>
    public required string TargetFramework { get; init; }

    /// <summary>Source document id.</summary>
    public required string DocumentId { get; init; }

    /// <summary>Source document name.</summary>
    public required string DocumentName { get; init; }

    /// <summary>Archive root folder.</summary>
    public required string Root { get; init; }

    /// <summary>Profiles of generated projects.</summary>
    public required IReadOnlyList<ManifestProfile> Profiles { get; init; }

    /// <summary>Central package versions.</summary>
    public required IReadOnlyList<ManifestPackage> Packages { get; init; }

    /// <summary>Generated files, ordered by path.</summary>
    public required IReadOnlyList<ManifestFile> Files { get; init; }

    /// <summary>Adjustments made during generation.</summary>
    public required IReadOnlyList<GenerationNote> Notes { get; init; }
}
