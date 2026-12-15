namespace Cascade.Model;

/// <summary>Always the same value.</summary>
public sealed record FixedDistribution : Distribution
{
    /// <summary>Value in microseconds.</summary>
    public required long ValueUs { get; init; }
}
