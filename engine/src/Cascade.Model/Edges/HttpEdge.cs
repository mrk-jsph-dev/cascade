namespace Cascade.Model;

/// <summary>Synchronous HTTP call.</summary>
public sealed record HttpEdge : Edge
{
    /// <summary>Where the connection starts.</summary>
    public required NodeEndpoint Source { get; init; }

    /// <summary>Where the connection ends.</summary>
    public required NodeEndpoint Target { get; init; }

    /// <summary>Connection settings.</summary>
    public required HttpEdgeSpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required EdgeSim Sim { get; init; }
}
