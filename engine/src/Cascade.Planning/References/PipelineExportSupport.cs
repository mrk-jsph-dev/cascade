namespace Cascade.Planning.References;

/// <summary>What the pipeline file of one platform can include, for the editor.</summary>
/// <param name="Platform">The platform, as the design stores it.</param>
/// <param name="Practices">Ids of the practices that have ready-made steps; the rest are described in the plan only.</param>
public sealed record PipelineExportSupport(string Platform, IReadOnlyList<string> Practices)
{
    /// <summary>Every platform a pipeline file can be written for.</summary>
    public static IReadOnlyList<PipelineExportSupport> All { get; } = [new("github-actions", WorkflowWriter.Written)];
}
