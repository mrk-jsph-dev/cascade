namespace Cascade.Model;

/// <summary>Simulation parameters of an external API.</summary>
public sealed record ExternalSim
{
    /// <summary>Response latency.</summary>
    public required Distribution Latency { get; init; }

    /// <summary>Probability that a call fails, in [0, 1].</summary>
    public required double ErrorProbability { get; init; }
}
