namespace Cascade.Model;

/// <summary>One service of the cloud design. It can run components or stand on its own.</summary>
public sealed record CloudService
{
    /// <summary>Stable id, unique among the services.</summary>
    public required string Id { get; init; }

    /// <summary>The user's name for it; without one it is called after the components it runs, or after the service.</summary>
    public string? Name { get; init; }

    /// <summary>A service of the provider catalog. This or <see cref="CustomService"/> is present exactly when the decision is confirmed or proposed.</summary>
    public string? MappingId { get; init; }

    /// <summary>A service the catalog does not list, in the user's own words.</summary>
    public string? CustomService { get; init; }

    /// <summary>Provenance of the service choice.</summary>
    public required Decision Decision { get; init; }

    /// <summary>The components it runs. A component runs on at most one service.</summary>
    public required IReadOnlyList<string> NodeIds { get; init; }

    /// <summary>Replica bounds, for container hosting.</summary>
    public HostingScaling? Scaling { get; init; }

    /// <summary>HTTP reachability, for container hosting.</summary>
    public IngressExposure? Ingress { get; init; }

    /// <summary>The user's notes about it.</summary>
    public string? Notes { get; init; }

    /// <summary>The group whose frame it sits in.</summary>
    public string? GroupId { get; init; }

    /// <summary>Named color, or null for the default. Visual only.</summary>
    public ColorToken? Color { get; init; }

    /// <summary>How the name is drawn, or null for the default. Visual only.</summary>
    public LabelStyle? Style { get; init; }

    /// <summary>How it differs in single environments.</summary>
    public required IReadOnlyList<ServiceEnvironment> Environments { get; init; }
}
