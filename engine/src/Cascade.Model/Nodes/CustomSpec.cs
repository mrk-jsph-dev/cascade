namespace Cascade.Model;

/// <summary>Settings of a custom component.</summary>
public sealed record CustomSpec
{
    /// <summary>What the component is, in the designer's words (for example: Search index).</summary>
    public string? Label { get; init; }

    /// <summary>The generic icon drawn on its card.</summary>
    public required CustomIcon Icon { get; init; }
}
