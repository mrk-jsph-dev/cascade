namespace Cascade.Model;

/// <summary>Canvas position of a node.</summary>
public sealed record NodePosition
{
    /// <summary>Node id.</summary>
    public required string NodeId { get; init; }

    /// <summary>Horizontal position in canvas units.</summary>
    public required int X { get; init; }

    /// <summary>Vertical position in canvas units.</summary>
    public required int Y { get; init; }
}
