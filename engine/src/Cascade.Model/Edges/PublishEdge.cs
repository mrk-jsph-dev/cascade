namespace Cascade.Model;

/// <summary>Publishing to a broker channel.</summary>
public sealed record PublishEdge : Edge
{
    /// <summary>Where the connection starts.</summary>
    public required NodeEndpoint Source { get; init; }

    /// <summary>Where the connection ends.</summary>
    public required ChannelEndpoint Target { get; init; }

    /// <summary>Connection settings.</summary>
    public required EmptySpec Spec { get; init; }

    /// <summary>Parameters of the former simulation, kept from older documents.</summary>
    public EdgeSim? Sim { get; init; }
}
