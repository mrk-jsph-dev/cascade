namespace Cascade.Model;

/// <summary>Deployment target and how nodes map onto its services.</summary>
public sealed record DeploymentProfile
{
    /// <summary>Deployment target.</summary>
    public required DeploymentTarget Target { get; init; }

    /// <summary>Cloud region, if the target has regions.</summary>
    public string? Region { get; init; }

    /// <summary>Environment profile.</summary>
    public required DeploymentEnvironment Environment { get; init; }

    /// <summary>Chosen hosting service per node; unlisted nodes use the catalog default.</summary>
    public required IReadOnlyList<ServiceMapping> Mapping { get; init; }

    /// <summary>Infrastructure-as-code language.</summary>
    public required InfrastructureLanguage Iac { get; init; }

    /// <summary>Deployment pipeline kind.</summary>
    public required PipelineKind Pipeline { get; init; }
}
