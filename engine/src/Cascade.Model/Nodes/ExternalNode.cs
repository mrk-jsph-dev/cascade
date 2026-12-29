namespace Cascade.Model;

/// <summary>Third-party HTTP API outside the generated system.</summary>
public sealed record ExternalNode : Node
{
    /// <summary>Settings.</summary>
    public required ExternalSpec Spec { get; init; }

    /// <summary>Parameters of the former simulation, kept from older documents.</summary>
    public ExternalSim? Sim { get; init; }
}
