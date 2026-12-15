namespace Cascade.Model;

/// <summary>A pinned package version.</summary>
public sealed record PackagePin
{
    /// <summary>Package id.</summary>
    public required string PackageId { get; init; }

    /// <summary>Semantic version.</summary>
    public required string Version { get; init; }
}
