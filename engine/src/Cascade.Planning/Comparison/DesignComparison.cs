namespace Cascade.Planning.Comparison;

/// <summary>What differs between an older and a newer version of a design.</summary>
public sealed record DesignComparison
{
    /// <summary>
    /// Whether the versions are the same design. The time of the last save, the app version that wrote
    /// the document and the saved view of each page are not compared.
    /// </summary>
    public required bool Identical { get; init; }

    /// <summary>Areas that differ, in a fixed order.</summary>
    public required IReadOnlyList<ComparisonArea> Areas { get; init; }

    /// <summary>Differences in how the design is drawn.</summary>
    public required LayoutComparison Layout { get; init; }
}
