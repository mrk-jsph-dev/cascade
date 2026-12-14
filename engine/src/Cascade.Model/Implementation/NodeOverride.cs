namespace Cascade.Model;

/// <summary>Per-node changes applied over the global implementation profile.</summary>
public sealed record NodeOverride
{
    /// <summary>Node the override applies to.</summary>
    public required string NodeId { get; init; }

    /// <summary>Options replacing the global choice for their category.</summary>
    public required IReadOnlyList<OptionChoice> Options { get; init; }

    /// <summary>Package versions replacing the global pins.</summary>
    public required IReadOnlyList<PackagePin> PackageVersions { get; init; }
}
