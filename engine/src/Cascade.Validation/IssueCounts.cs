namespace Cascade.Validation;

/// <summary>Number of issues per severity, counted before any truncation.</summary>
public sealed record IssueCounts
{
    /// <summary>Errors.</summary>
    public required int Errors { get; init; }

    /// <summary>Warnings.</summary>
    public required int Warnings { get; init; }

    /// <summary>Informational issues.</summary>
    public required int Infos { get; init; }
}
