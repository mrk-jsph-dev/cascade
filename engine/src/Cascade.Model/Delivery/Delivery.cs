namespace Cascade.Model;

/// <summary>Deployment and pipeline intent.</summary>
/// <remarks>Nothing here affects simulation, and Cascade never deploys or runs it.</remarks>
public sealed record Delivery
{
    /// <summary>The deployment target; present exactly when <see cref="TargetDecision"/> is confirmed or proposed.</summary>
    public DeliveryTarget? Target { get; init; }

    /// <summary>Provenance of the target.</summary>
    public required Decision TargetDecision { get; init; }

    /// <summary>Deployment environments, in the user's order.</summary>
    public required IReadOnlyList<DeliveryEnvironment> Environments { get; init; }

    /// <summary>The services of the cloud design, in the user's order.</summary>
    public required IReadOnlyList<CloudService> Services { get; init; }

    /// <summary>Connections between those services.</summary>
    public required IReadOnlyList<CloudConnection> Connections { get; init; }

    /// <summary>CI/CD intent.</summary>
    public required PipelineDesign Pipeline { get; init; }
}
