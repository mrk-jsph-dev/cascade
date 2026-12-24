namespace Cascade.Model;

/// <summary>
/// A visual-only shape, text, sticky note or freeform arrow. Annotations are never part of the
/// semantic model: they are drawn in the page's diagram, and only a note marked
/// <see cref="IncludeInPlan"/> reaches the plan, as an unverified designer note quoted as data.
/// </summary>
/// <remarks>Every shape but an arrow uses <see cref="X"/>, <see cref="Y"/>, <see cref="Width"/> and <see cref="Height"/>; an arrow uses <see cref="Points"/>.</remarks>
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

    /// <summary>An arrow's points, from its tail to its head.</summary>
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

    /// <summary>On a note: export it under the plan's unverified designer notes.</summary>
    public bool? IncludeInPlan { get; init; }

    /// <summary>On a note: the page it links to.</summary>
    public string? LinkPageId { get; init; }
}
