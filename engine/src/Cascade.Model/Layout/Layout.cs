namespace Cascade.Model;

/// <summary>Visual placement of nodes and groups on one page; never affects planning content.</summary>
public sealed record Layout
{
    /// <summary>Node positions.</summary>
    public required IReadOnlyList<NodePosition> Nodes { get; init; }

    /// <summary>Cloud service positions, or null when the page never showed one.</summary>
    public IReadOnlyList<ServicePosition>? Services { get; init; }

    /// <summary>Pipeline stage positions, or null when the page never showed one.</summary>
    public IReadOnlyList<StagePosition>? Stages { get; init; }

    /// <summary>Group rectangles.</summary>
    public required IReadOnlyList<GroupBounds> Groups { get; init; }

    /// <summary>True when the page shows everything on it as one card; null when it shows the items.</summary>
    public bool? Collapsed { get; init; }

    /// <summary>Saved canvas viewport.</summary>
    public required Viewport Viewport { get; init; }
}
