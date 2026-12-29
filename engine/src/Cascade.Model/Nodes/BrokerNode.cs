namespace Cascade.Model;

/// <summary>Provider-neutral message broker.</summary>
public sealed record BrokerNode : Node
{
    /// <summary>Settings.</summary>
    public required BrokerSpec Spec { get; init; }

    /// <summary>Parameters of the former simulation, kept from older documents.</summary>
    public BrokerSim? Sim { get; init; }
}
