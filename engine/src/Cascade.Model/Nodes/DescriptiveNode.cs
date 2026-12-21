namespace Cascade.Model;

/// <summary>
/// A component Cascade describes in the plan but does not simulate: it has no simulation
/// parameters, and its connections are <see cref="UsesEdge"/> relationships.
/// </summary>
public abstract record DescriptiveNode : Node
{
    /// <summary>Simulation parameters; always empty.</summary>
    public required EmptySim Sim { get; init; }
}
