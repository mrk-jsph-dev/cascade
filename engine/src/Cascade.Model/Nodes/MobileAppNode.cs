namespace Cascade.Model;

/// <summary>Mobile client app. Described in the plan; not simulated.</summary>
public sealed record MobileAppNode : DescriptiveNode
{
    /// <summary>Settings; none.</summary>
    public required EmptySpec Spec { get; init; }
}
