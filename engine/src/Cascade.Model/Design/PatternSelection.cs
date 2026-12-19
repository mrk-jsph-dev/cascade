namespace Cascade.Model;

/// <summary>An opt-in engineering pattern for a scope.</summary>
/// <remarks>Selecting a pattern records intent, not that it was implemented.</remarks>
public sealed record PatternSelection
{
    /// <summary>Design item id.</summary>
    public required string Id { get; init; }

    /// <summary>The pattern.</summary>
    public required EngineeringPattern Pattern { get; init; }

    /// <summary>Where the pattern applies.</summary>
    public required DesignScope Scope { get; init; }

    /// <summary>The problem the pattern addresses here.</summary>
    public required string Purpose { get; init; }

    /// <summary>Whether the pattern is adopted.</summary>
    public required Decision Decision { get; init; }

    /// <summary>How to verify the pattern is in place.</summary>
    public required IReadOnlyList<string> Verification { get; init; }
}
