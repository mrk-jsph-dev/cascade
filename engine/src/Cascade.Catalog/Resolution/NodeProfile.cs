namespace Cascade.Catalog.Resolution;

/// <summary>
/// The effective implementation choices of one generated component: an option for every
/// category relevant to it, and the package versions pinned for it.
/// </summary>
public sealed record NodeProfile
{
    /// <summary>Node id.</summary>
    public required string NodeId { get; init; }

    /// <summary>Node kind as written in documents (gateway, service or worker).</summary>
    public required string NodeKind { get; init; }

    /// <summary>One option per relevant category, in catalog category order.</summary>
    public required IReadOnlyList<ResolvedOption> Options { get; init; }

    /// <summary>Pinned package versions, ordered by package id.</summary>
    public required IReadOnlyList<ResolvedPin> Pins { get; init; }

    /// <summary>Override categories that are not relevant to the component and therefore have no effect.</summary>
    public required IReadOnlyList<string> IgnoredOverrides { get; init; }

    /// <summary>Returns the effective option of a category, if the category is relevant.</summary>
    public string? OptionFor(string category) =>
        Options.FirstOrDefault(o => string.Equals(o.Category, category, StringComparison.Ordinal))?.Option;

    /// <summary>Returns the pinned version of a package, if pinned.</summary>
    public string? PinFor(string packageId) =>
        Pins.FirstOrDefault(p => string.Equals(p.PackageId, packageId, StringComparison.OrdinalIgnoreCase))?.Version;
}
