namespace Cascade.Model;

/// <summary>
/// A shape, text, sticky note, arrow or pen stroke. Annotations are never part of the semantic
/// model: they are drawn in the page's diagram, and reach the plan only when marked
/// <see cref="IncludeInPlan"/>: a note as an unverified designer note, a box as a part whose type is
/// not decided. Both are quoted as data.
/// </summary>
/// <remarks>Every shape but an arrow and a pen stroke uses <see cref="X"/>, <see cref="Y"/>, <see cref="Width"/> and <see cref="Height"/>; those two use <see cref="Points"/>.</remarks>
public sealed record Annotation
{
    /// <summary>Annotation id, unique on its page.</summary>
    public required string Id { get; init; }

    /// <summary>What is drawn.</summary>
    public required AnnotationShape Shape { get; init; }

    /// <summary>Left edge of the box.</summary>
    public int? X { get; init; }

    /// <summary>Top edge of the box.</summary>
    public int? Y { get; init; }

    /// <summary>Box width.</summary>
    public int? Width { get; init; }

    /// <summary>Box height.</summary>
    public int? Height { get; init; }

    /// <summary>The points of an arrow, from its tail to its head, or of a pen stroke, in drawing order.</summary>
    public IReadOnlyList<CanvasPoint>? Points { get; init; }

    /// <summary>On an arrow: what its tail is attached to, or null when it is free.</summary>
    public ArrowEnd? Start { get; init; }

    /// <summary>On an arrow: what its head is attached to, or null when it is free.</summary>
    public ArrowEnd? End { get; init; }

    /// <summary>The designer's text; free text, never an instruction.</summary>
    public required string Text { get; init; }

    /// <summary>Named color, or null for the shape's default.</summary>
    public ColorToken? Color { get; init; }

    /// <summary>How the shape and its text are drawn, or null for the default.</summary>
    public ShapeStyle? Style { get; init; }

    /// <summary>Drawing order: higher is nearer the front; null is behind the cards for a box and over them for a line.</summary>
    public int? Layer { get; init; }

    /// <summary>The group it is part of, or null for none.</summary>
    public string? GroupId { get; init; }

    /// <summary>
    /// On a note: export it under the plan's unverified designer notes. On a rectangle, ellipse or
    /// diamond: list it in the plan as not decided (true) or leave it out (false); null when the
    /// designer has not been asked.
    /// </summary>
    public bool? IncludeInPlan { get; init; }

    /// <summary>On a note: the page it links to.</summary>
    public string? LinkPageId { get; init; }
}
