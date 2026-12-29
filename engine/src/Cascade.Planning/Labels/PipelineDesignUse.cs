namespace Cascade.Planning.Labels;

/// <summary>Whether a design uses what only a drawn pipeline can record.</summary>
internal static class PipelineDesignUse
{
    // The step actions that a pipeline that is not drawn can have.
    private static readonly HashSet<string> EarlierActions = new(StringComparer.Ordinal)
    {
        PipelineAction.Checkout, PipelineAction.SetupDotnet, PipelineAction.DotnetBuild, PipelineAction.DotnetTest, PipelineAction.DependencyAudit,
        PipelineAction.SetupRuntime, PipelineAction.Build, PipelineAction.Test, PipelineAction.Audit,
        PipelineAction.AzureLogin, PipelineAction.AwsLogin, PipelineAction.GcpLogin, PipelineAction.DeployInfrastructure, PipelineAction.Run,
    };

    /// <summary>
    /// Whether the design draws a stage on a page, or has a trigger, condition, note or step that only one can
    /// add. The files of a design without any of it stay byte for byte as they were.
    /// </summary>
    public static bool InUse(CascadeDocument document)
    {
        PipelineDesign pipeline = document.Design.Delivery.Pipeline;
        return document.Pages.Any(p => p.Layout.Stages is { Count: > 0 })
            || pipeline.CustomPlatform is not null
            || pipeline.Triggers is { Count: > 0 }
            || pipeline.Stages.Any(s => s.RunsOn is not null || s.RunWhen is not null || s.GroupId is not null
                || s.Steps.Any(t => t.NodeId is not null || t.Notes is not null || !EarlierActions.Contains(t.Action)));
    }
}
