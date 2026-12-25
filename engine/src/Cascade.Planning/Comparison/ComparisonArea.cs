namespace Cascade.Planning.Comparison;

/// <summary>The differences in one area of the design. Areas without differences are left out.</summary>
public sealed record ComparisonArea
{
    /// <summary>Area heading, for example "Components".</summary>
    public required string Title { get; init; }

    /// <summary>Items that differ, in the newer design's order, with removed ones last.</summary>
    public required IReadOnlyList<ComparisonItem> Items { get; init; }
}
