namespace Cascade.Model;

/// <summary>A measurable objective supplied by the user.</summary>
public sealed record QualityTarget
{
    /// <summary>What is measured.</summary>
    public required string Metric { get; init; }

    /// <summary>How the measurement is compared with the value.</summary>
    public required TargetComparator Comparator { get; init; }

    /// <summary>Target value.</summary>
    public required double Value { get; init; }

    /// <summary>Unit of the value.</summary>
    public required string Unit { get; init; }
}
