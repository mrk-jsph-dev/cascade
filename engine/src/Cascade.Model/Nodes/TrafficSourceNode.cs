namespace Cascade.Model;

/// <summary>A source of load from the former simulation, kept from older documents.</summary>
public sealed record TrafficSourceNode : Node
{
    /// <summary>Settings.</summary>
    public required TrafficSourceSpec Spec { get; init; }

    /// <summary>Parameters of the former simulation, kept from older documents.</summary>
    public EmptySim? Sim { get; init; }
}
