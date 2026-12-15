namespace Cascade.Catalog.Data;

/// <summary>A dependency of a package version on another package, with NuGet's version range notation.</summary>
public sealed record PackageRequirement
{
    /// <summary>Required package id.</summary>
    public required string PackageId { get; init; }

    /// <summary>Allowed versions, for example <c>[10.0.15, 11.0.0)</c>.</summary>
    public required string Range { get; init; }
}
