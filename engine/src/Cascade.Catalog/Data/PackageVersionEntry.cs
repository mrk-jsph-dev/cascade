namespace Cascade.Catalog.Data;

/// <summary>One published version of a catalog package.</summary>
public sealed record PackageVersionEntry
{
    /// <summary>Semantic version.</summary>
    public required string Version { get; init; }

    /// <summary>Verification state.</summary>
    public required VersionStatus Status { get; init; }

    /// <summary>Target frameworks the version supports.</summary>
    public required IReadOnlyList<string> Tfms { get; init; }

    /// <summary>Dependencies on other catalog packages.</summary>
    public required IReadOnlyList<PackageRequirement> Requires { get; init; }

    /// <summary>Known advisories affecting this version.</summary>
    public required IReadOnlyList<Advisory> Advisories { get; init; }
}
