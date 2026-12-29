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

    /// <summary>The triggers it runs for; null for all of them.</summary>
    public IReadOnlyList<PipelineTriggerKind>? RunsOn { get; init; }

    /// <summary>When it runs, if not only after the stages it waits for succeeded.</summary>
    public StageCondition? RunWhen { get; init; }

    /// <summary>The boundary it is drawn in.</summary>
    public string? GroupId { get; init; }

    /// <summary>Named color, or null for the default. Visual only.</summary>
    public ColorToken? Color { get; init; }

    /// <summary>How the name is drawn, or null for the default. Visual only.</summary>
    public LabelStyle? Style { get; init; }

    /// <summary>Steps, in order.</summary>
    public required IReadOnlyList<PipelineStep> Steps { get; init; }
}
