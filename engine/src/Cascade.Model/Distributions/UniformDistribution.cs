namespace Cascade.Model;

/// <summary>Uniformly distributed between two bounds.</summary>
public sealed record UniformDistribution : Distribution
{
    /// <summary>Lower bound in microseconds.</summary>
    public required long MinUs { get; init; }

    /// <summary>Upper bound in microseconds.</summary>
    public required long MaxUs { get; init; }
}
