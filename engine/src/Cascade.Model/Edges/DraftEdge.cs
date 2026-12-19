namespace Cascade.Model;

/// <summary>A connection whose meaning has not been chosen.</summary>
/// <remarks>It has no simulation parameters, is neither simulated nor generated, and is never reported as a verified relationship.</remarks>
public sealed record DraftEdge : Edge
{
    /// <summary>Where the connection starts.</summary>
    public required NodeEndpoint Source { get; init; }

    /// <summary>Where the connection ends.</summary>
    public required NodeEndpoint Target { get; init; }

    /// <summary>What the user means by the connection.</summary>
    public required DraftEdgeSpec Spec { get; init; }
}
