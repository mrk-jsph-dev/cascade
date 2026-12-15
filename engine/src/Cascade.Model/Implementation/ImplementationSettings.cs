namespace Cascade.Model;

/// <summary>Code generation and deployment choices.</summary>
public sealed record ImplementationSettings
{
    /// <summary>Dependency catalog version the choices refer to.</summary>
    public required string CatalogVersion { get; init; }

    /// <summary>Choices applied to every node.</summary>
    public required ImplementationProfile Global { get; init; }

    /// <summary>Per-node changes over the global profile.</summary>
    public required IReadOnlyList<NodeOverride> Overrides { get; init; }

    /// <summary>Deployment target and service mapping.</summary>
    public required DeploymentProfile Deployment { get; init; }
}
