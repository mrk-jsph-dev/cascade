namespace Cascade.Model;

/// <summary>Canvas pan and zoom.</summary>
public sealed record Viewport
{
    /// <summary>Horizontal pan offset.</summary>
    public required int X { get; init; }

    /// <summary>Vertical pan offset.</summary>
    public required int Y { get; init; }

    /// <summary>Zoom factor.</summary>
    public required double Zoom { get; init; }
}
