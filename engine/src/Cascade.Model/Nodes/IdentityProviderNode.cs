namespace Cascade.Model;

/// <summary>Service that signs users in and issues tokens.</summary>
public sealed record IdentityProviderNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
