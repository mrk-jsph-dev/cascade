namespace Cascade.Model;

/// <summary>Technology choices for generated code.</summary>
public sealed record ImplementationProfile
{
    /// <summary>Technology ecosystem.</summary>
    public required Ecosystem Ecosystem { get; init; }

    /// <summary>Chosen option per catalog category.</summary>
    public required IReadOnlyList<OptionChoice> Options { get; init; }

    /// <summary>Package versions pinned over the catalog defaults.</summary>
    public required IReadOnlyList<PackagePin> PackageVersions { get; init; }

    /// <summary>Optional parts of the generated project.</summary>
    public required IncludeOptions Include { get; init; }
}
