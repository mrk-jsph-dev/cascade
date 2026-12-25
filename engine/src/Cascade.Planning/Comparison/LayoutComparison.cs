namespace Cascade.Planning.Comparison;

/// <summary>
/// How many parts of the drawing differ only in how they look. Parts that were added or removed are
/// not counted.
/// </summary>
public sealed record LayoutComparison
{
    /// <summary>Components, boundaries, shapes and arrows with another position, size or path, per page.</summary>
    public required int Moved { get; init; }

    /// <summary>Components, boundaries and shapes with another color, font or line style.</summary>
    public required int Restyled { get; init; }

    /// <summary>Lists whose items are the same but come in another order, such as the drawing order.</summary>
    public required int Reordered { get; init; }
}
