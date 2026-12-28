namespace Cascade.Model;

/// <summary>CI/CD intent.</summary>
public sealed record PipelineDesign
{
    /// <summary>
    /// The platform. Either this or <see cref="CustomPlatform"/> is present when
    /// <see cref="PlatformDecision"/> is confirmed or proposed, and neither otherwise.
    /// </summary>
    public PipelinePlatform? Platform { get; init; }

    /// <summary>A platform in the user's own words; no file is written for it.</summary>
    public string? CustomPlatform { get; init; }

    /// <summary>Provenance of the platform.</summary>
    public required Decision PlatformDecision { get; init; }

    /// <summary>What starts the pipeline; null or empty when a person starts it.</summary>
    public IReadOnlyList<PipelineTrigger>? Triggers { get; init; }

    /// <summary>Stages, in the user's order.</summary>
    public required IReadOnlyList<PipelineStage> Stages { get; init; }
}
