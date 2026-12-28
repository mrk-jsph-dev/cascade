using static System.FormattableString;

namespace Cascade.Planning.Labels;

/// <summary>
/// How a pipeline stage is drawn. The web app does the same in <c>studio/pipelineStages.ts</c>, and
/// the exported diagrams are compared with the canvas.
/// </summary>
internal static class StageCard
{
    /// <summary>The second line of its card: when it runs, where it deploys, and how many steps it has.</summary>
    public static string Subtitle(CascadeDocument document, PipelineStage stage)
    {
        string? condition = stage.RunWhen is null ? null : PlanLabels.Condition(stage.RunWhen);
        string? environment = document.Design.Delivery.Environments.FirstOrDefault(e => e.Id == stage.EnvironmentId)?.Name;
        string steps = stage.Steps.Count switch { 0 => "No steps yet", 1 => "1 step", int count => Invariant($"{count} steps") };
        return string.Join(" · ", new[] { condition, environment, steps }.OfType<string>());
    }

    /// <summary>The color of its card.</summary>
    public static ColorToken Color(PipelineStageKind kind) => kind switch
    {
        PipelineStageKind.Build => ColorToken.Blue,
        PipelineStageKind.Test => ColorToken.Green,
        PipelineStageKind.Scan => ColorToken.Violet,
        PipelineStageKind.Deploy => ColorToken.Amber,
        PipelineStageKind.Custom => ColorToken.Slate,
        _ => throw new ArgumentOutOfRangeException(nameof(kind)),
    };
}
