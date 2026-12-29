namespace Cascade.Model;

/// <summary>
/// A component the plan describes by its technology choices alone: it has no settings of its own, and its connections are <see cref="UsesEdge"/> relationships.
/// </summary>
public abstract record DescriptiveNode : Node
{
    /// <summary>Always empty; kept from older documents.</summary>
    public EmptySim? Sim { get; init; }
}
