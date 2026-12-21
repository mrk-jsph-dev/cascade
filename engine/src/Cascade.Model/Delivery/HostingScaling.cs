namespace Cascade.Model;

/// <summary>Replica bounds for container hosting, chosen by the user.</summary>
public sealed record HostingScaling
{
    /// <summary>Fewest replicas, 0 to 1000.</summary>
    public required int MinReplicas { get; init; }

    /// <summary>Most replicas, 1 to 1000.</summary>
    public required int MaxReplicas { get; init; }
}
