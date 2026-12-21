namespace Cascade.Model;

/// <summary>Function run on demand by an event or request. Described in the plan; not simulated.</summary>
public sealed record FunctionNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
