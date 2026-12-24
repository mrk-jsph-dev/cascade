namespace Cascade.Model;

/// <summary>Server that offers tools and data to AI agents, for example over the Model Context Protocol. Described in the plan; not simulated.</summary>
public sealed record ToolServerNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
