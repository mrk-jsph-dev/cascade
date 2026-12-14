namespace Cascade.Model;

/// <summary>Simulation parameters of a database.</summary>
public sealed record DatabaseSim
{
    /// <summary>Latency of reads.</summary>
    public required Distribution ReadLatency { get; init; }

    /// <summary>Latency of writes.</summary>
    public required Distribution WriteLatency { get; init; }
}
