using Cascade.Model;

namespace Cascade.Catalog.Data;

/// <summary>A combination of options verified together by the generated-project CI matrix.</summary>
public sealed record TestedProfile
{
    /// <summary>Profile key.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>Summary of the choices.</summary>
    public required string Description { get; init; }

    /// <summary>
    /// Date (ISO 8601) the generated-project CI matrix last passed for this profile with this
    /// catalog's versions; null until it has.
    /// </summary>
    public string? VerifiedOn { get; init; }

    /// <summary>One option per category.</summary>
    public required IReadOnlyList<OptionChoice> Options { get; init; }

    /// <summary>Returns the profile's option for a category, if it has one.</summary>
    public string? OptionFor(string category) =>
        Options.FirstOrDefault(o => string.Equals(o.Category, category, StringComparison.Ordinal))?.Option;
}
