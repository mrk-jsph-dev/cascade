namespace Cascade.Model;

/// <summary>Browser front end. Described in the plan; not simulated.</summary>
public sealed record WebAppNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
