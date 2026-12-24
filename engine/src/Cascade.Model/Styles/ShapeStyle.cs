namespace Cascade.Model;

/// <summary>
/// How a group, shape, note, text or arrow is drawn. Visual only; a null property keeps the
/// default look. Colors come from the named palette.
/// </summary>
public sealed record ShapeStyle
{
    /// <summary>Background, or <see cref="FillColor.None"/> for transparent.</summary>
    public FillColor? Fill { get; init; }

    /// <summary>Text color.</summary>
    public ColorToken? TextColor { get; init; }

    /// <summary>Text size in canvas pixels, 8 to 96.</summary>
    public int? FontSize { get; init; }

    /// <summary>Typeface.</summary>
    public FontFamily? FontFamily { get; init; }

    /// <summary>Bold text.</summary>
    public bool? Bold { get; init; }

    /// <summary>Italic text.</summary>
    public bool? Italic { get; init; }

    /// <summary>Horizontal text alignment.</summary>
    public TextAlign? Align { get; init; }

    /// <summary>Border or line pattern.</summary>
    public StrokeStyle? Stroke { get; init; }

    /// <summary>Border or line weight.</summary>
    public StrokeWidth? StrokeWidth { get; init; }

    /// <summary>On an arrow: which ends carry a head.</summary>
    public Arrowheads? Arrowheads { get; init; }
}
