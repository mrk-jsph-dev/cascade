namespace Cascade.Model;

/// <summary>Consuming from a broker channel.</summary>
public sealed record ConsumeEdge : Edge
{
    /// <summary>Where the connection starts.</summary>
    public required ChannelEndpoint Source { get; init; }

    /// <summary>Where the connection ends.</summary>
    public required NodeEndpoint Target { get; init; }

    /// <summary>Connection settings.</summary>
    public required ConsumeEdgeSpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required EdgeSim Sim { get; init; }
}
