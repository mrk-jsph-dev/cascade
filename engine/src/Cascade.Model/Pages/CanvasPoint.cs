namespace Cascade.Model;

/// <summary>A point on a page, in canvas coordinates.</summary>
public sealed record CanvasPoint
{
    /// <summary>Horizontal coordinate.</summary>
    public required int X { get; init; }

    /// <summary>Vertical coordinate.</summary>
    public required int Y { get; init; }
}
