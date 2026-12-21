namespace Cascade.Model;

/// <summary>A deployment environment.</summary>
public sealed record DeliveryEnvironment
{
    /// <summary>Environment id.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Name { get; init; }

    /// <summary>Purpose of the environment.</summary>
    public required EnvironmentKind Kind { get; init; }

    /// <summary>Whether deployments wait for a person.</summary>
    public required ApprovalPolicy Approval { get; init; }
}
