namespace Cascade.Model;

/// <summary>Service that runs AI models and answers requests to them. Described in the plan; not simulated.</summary>
public sealed record ModelProviderNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
