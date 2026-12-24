namespace Cascade.Model;

/// <summary>How a component's name is drawn. Visual only; a null property keeps the default look.</summary>
public sealed record LabelStyle
{
    /// <summary>Text size in canvas pixels, 8 to 96.</summary>
    public int? FontSize { get; init; }

    /// <summary>Typeface.</summary>
    public FontFamily? FontFamily { get; init; }

    /// <summary>Bold text.</summary>
    public bool? Bold { get; init; }

    /// <summary>Italic text.</summary>
    public bool? Italic { get; init; }
}
