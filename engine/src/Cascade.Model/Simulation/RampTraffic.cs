namespace Cascade.Model;

/// <summary>Rate changing linearly over the scenario duration.</summary>
public sealed record RampTraffic : TrafficPattern
{
    /// <summary>Rate at the start.</summary>
    public required double FromRps { get; init; }

    /// <summary>Rate at the end.</summary>
    public required double ToRps { get; init; }
}
