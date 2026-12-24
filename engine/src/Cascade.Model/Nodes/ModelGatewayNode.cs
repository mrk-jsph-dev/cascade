namespace Cascade.Model;

/// <summary>Entry point that routes and controls requests to AI models. Described in the plan; not simulated.</summary>
public sealed record ModelGatewayNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
