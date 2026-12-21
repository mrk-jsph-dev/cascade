namespace Cascade.Model;

/// <summary>CI/CD intent.</summary>
public sealed record PipelineDesign
{
    /// <summary>The platform; present exactly when <see cref="PlatformDecision"/> is confirmed or proposed.</summary>
    public PipelinePlatform? Platform { get; init; }

    /// <summary>Provenance of the platform.</summary>
    public required Decision PlatformDecision { get; init; }

    /// <summary>Stages, in the user's order.</summary>
    public required IReadOnlyList<PipelineStage> Stages { get; init; }
}
