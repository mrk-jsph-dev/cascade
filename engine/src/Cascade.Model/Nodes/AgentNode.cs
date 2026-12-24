namespace Cascade.Model;

/// <summary>Program that uses an AI model to decide which steps and tools to use. Described in the plan; not simulated.</summary>
public sealed record AgentNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
