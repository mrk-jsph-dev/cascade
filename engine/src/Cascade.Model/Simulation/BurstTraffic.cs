namespace Cascade.Model;

/// <summary>Base rate with a burst at the start of every period.</summary>
public sealed record BurstTraffic : TrafficPattern
{
    /// <summary>Rate outside bursts.</summary>
    public required double BaseRps { get; init; }

    /// <summary>Rate during bursts.</summary>
    public required double BurstRps { get; init; }

    /// <summary>Time between burst starts in milliseconds.</summary>
    public required int PeriodMs { get; init; }

    /// <summary>Length of each burst in milliseconds.</summary>
    public required int BurstMs { get; init; }
}
