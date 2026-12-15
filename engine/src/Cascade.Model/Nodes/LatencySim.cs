namespace Cascade.Model;

/// <summary>A single latency distribution.</summary>
public sealed record LatencySim
{
    /// <summary>Added latency.</summary>
    public required Distribution Latency { get; init; }
}
