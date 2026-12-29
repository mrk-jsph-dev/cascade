namespace Cascade.Model;

/// <summary>Former simulation parameters, kept from older documents, of a database.</summary>
public sealed record DatabaseSim
{
    /// <summary>Latency of reads.</summary>
    public required Distribution ReadLatency { get; init; }

    /// <summary>Latency of writes.</summary>
    public required Distribution WriteLatency { get; init; }
}
