using Cascade.Catalog.Data;
using Cascade.Catalog.Licensing;
using Cascade.Catalog.Resolution;

namespace Cascade.Generation.Compatibility;

/// <summary>One edge of the package graph: a project referencing a package at its effective version.</summary>
public sealed record PackageUse
{
    /// <summary>Referencing project.</summary>
    public required string Project { get; init; }

    /// <summary>Component the project implements; null for shared projects.</summary>
    public string? NodeId { get; init; }

    /// <summary>Package id.</summary>
    public required string PackageId { get; init; }

    /// <summary>Effective version.</summary>
    public required string Version { get; init; }

    /// <summary>Whether the version is the catalog's, the global pin or the component's pin.</summary>
    public required Provenance Provenance { get; init; }

    /// <summary>Catalog status of the version; null when the catalog does not list it.</summary>
    public VersionStatus? Status { get; init; }

    /// <summary>SPDX license expression.</summary>
    public required string License { get; init; }

    /// <summary>License classification.</summary>
    public required LicenseClass LicenseClass { get; init; }

    /// <summary>Known advisories affecting the version.</summary>
    public required IReadOnlyList<Advisory> Advisories { get; init; }
}
