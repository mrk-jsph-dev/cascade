namespace Cascade.Model;

/// <summary>Visual placement of nodes and groups on one page; never affects simulation or planning content.</summary>
public sealed record Layout
{
    /// <summary>Node positions.</summary>
    public required IReadOnlyList<NodePosition> Nodes { get; init; }

    /// <summary>Group rectangles.</summary>
    public required IReadOnlyList<GroupBounds> Groups { get; init; }

    /// <summary>Saved canvas viewport.</summary>
    public required Viewport Viewport { get; init; }
}
