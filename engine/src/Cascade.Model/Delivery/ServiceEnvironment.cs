namespace Cascade.Model;

/// <summary>How a cloud service differs in one environment.</summary>
public sealed record ServiceEnvironment
{
    /// <summary>The environment.</summary>
    public required string EnvironmentId { get; init; }

    /// <summary>Whether the environment has the service at all.</summary>
    public required bool Used { get; init; }

    /// <summary>Its size there, in the user's own words.</summary>
    public string? Size { get; init; }

    /// <summary>Replica bounds there, for container hosting.</summary>
    public HostingScaling? Scaling { get; init; }
}
