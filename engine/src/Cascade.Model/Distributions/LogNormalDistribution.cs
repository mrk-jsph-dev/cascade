namespace Cascade.Model;

/// <summary>Log-normal distribution given by its median and 99th percentile.</summary>
public sealed record LogNormalDistribution : Distribution
{
    /// <summary>Median in microseconds.</summary>
    public required long P50Us { get; init; }

    /// <summary>99th percentile in microseconds.</summary>
    public required long P99Us { get; init; }
}
