namespace Cascade.Model;

/// <summary>How one component is hosted on the deployment target.</summary>
public sealed record HostingResource
{
    /// <summary>The hosted component.</summary>
    public required string NodeId { get; init; }

    /// <summary>Mapping of the target in the provider catalog; present exactly when the decision is confirmed or proposed.</summary>
    public string? MappingId { get; init; }

    /// <summary>Provenance of the mapping.</summary>
    public required Decision Decision { get; init; }

    /// <summary>Replica bounds, for container hosting.</summary>
    public HostingScaling? Scaling { get; init; }

    /// <summary>HTTP reachability, for container hosting.</summary>
    public IngressExposure? Ingress { get; init; }
}
