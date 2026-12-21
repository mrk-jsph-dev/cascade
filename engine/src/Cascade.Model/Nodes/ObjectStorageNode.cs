namespace Cascade.Model;

/// <summary>Store for files and other unstructured objects. Described in the plan; not simulated.</summary>
public sealed record ObjectStorageNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
