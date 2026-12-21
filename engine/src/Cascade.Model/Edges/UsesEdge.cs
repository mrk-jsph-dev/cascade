namespace Cascade.Model;

/// <summary>
/// A described relationship with a component Cascade does not simulate (see <see cref="DescriptiveNode"/>).
/// It is listed in the plan and drawn in the diagram, but never simulated.
/// </summary>
public sealed record UsesEdge : Edge
{
    /// <summary>Where the relationship starts.</summary>
    public required NodeEndpoint Source { get; init; }

    /// <summary>Where it ends.</summary>
    public required NodeEndpoint Target { get; init; }

    /// <summary>What it is for.</summary>
    public required UsesEdgeSpec Spec { get; init; }
}
