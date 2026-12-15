namespace Cascade.Catalog.Data;

/// <summary>A NuGet package generated projects may reference.</summary>
public sealed record CatalogPackage
{
    /// <summary>NuGet package id.</summary>
    public required string Id { get; init; }

    /// <summary>SPDX license expression.</summary>
    public required string License { get; init; }

    /// <summary>Source repository.</summary>
    public required string ProjectUrl { get; init; }

    /// <summary>Known versions; exactly one is <see cref="VersionStatus.Recommended"/>.</summary>
    public required IReadOnlyList<PackageVersionEntry> Versions { get; init; }
}
