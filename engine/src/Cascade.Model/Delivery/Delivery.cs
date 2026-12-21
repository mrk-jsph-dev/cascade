namespace Cascade.Model;

/// <summary>Deployment and pipeline intent.</summary>
/// <remarks>Nothing here affects simulation or scaffold generation, and Cascade never deploys or runs it.</remarks>
public sealed record Delivery
{
    /// <summary>The deployment target; present exactly when <see cref="TargetDecision"/> is confirmed or proposed.</summary>
    public DeliveryTarget? Target { get; init; }

    /// <summary>Provenance of the target.</summary>
    public required Decision TargetDecision { get; init; }

    /// <summary>Deployment environments, in the user's order.</summary>
    public required IReadOnlyList<DeliveryEnvironment> Environments { get; init; }

    /// <summary>How components are hosted on the target.</summary>
    public required IReadOnlyList<HostingResource> Resources { get; init; }

    /// <summary>CI/CD intent.</summary>
    public required PipelineDesign Pipeline { get; init; }
}
