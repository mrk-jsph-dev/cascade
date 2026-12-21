namespace Cascade.Model;

/// <summary>Content delivery network that serves cached content from locations near users. Described in the plan; not simulated.</summary>
public sealed record CdnNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
