namespace Cascade.Model;

/// <summary>Rate that changes once.</summary>
public sealed record StepTraffic : TrafficPattern
{
    /// <summary>Rate before the step.</summary>
    public required double FromRps { get; init; }

    /// <summary>Rate after the step.</summary>
    public required double ToRps { get; init; }

    /// <summary>Time of the step in milliseconds.</summary>
    public required int AtMs { get; init; }
}
