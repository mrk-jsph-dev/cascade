namespace Cascade.Model;

/// <summary>One pipeline stage.</summary>
public sealed record PipelineStage
{
    /// <summary>Stage id.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Name { get; init; }

    /// <summary>What the stage does.</summary>
    public required PipelineStageKind Kind { get; init; }

    /// <summary>Ids of stages that must finish first.</summary>
    public required IReadOnlyList<string> DependsOn { get; init; }

    /// <summary>The environment a deploy stage targets.</summary>
    public string? EnvironmentId { get; init; }

    /// <summary>Steps, in order.</summary>
    public required IReadOnlyList<PipelineStep> Steps { get; init; }
}
