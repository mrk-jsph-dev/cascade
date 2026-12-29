namespace Cascade.Model;

/// <summary>Function run on demand by an event or request.</summary>
public sealed record FunctionNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
