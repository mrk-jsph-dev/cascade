namespace Cascade.Model;

/// <summary>Index that finds stored content by the similarity of its embeddings. Described in the plan; not simulated.</summary>
public sealed record VectorIndexNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
