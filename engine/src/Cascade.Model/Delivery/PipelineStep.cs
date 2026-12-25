namespace Cascade.Model;

/// <summary>A pipeline step.</summary>
public sealed record PipelineStep
{
    /// <summary>Step id.</summary>
    public required string Id { get; init; }

    /// <summary>The preset, or <see cref="PipelineAction.Run"/> for a custom command.</summary>
    public required PipelineAction Action { get; init; }

    /// <summary>
    /// The build tool; present exactly when the action is <see cref="PipelineAction.SetupRuntime"/>,
    /// <see cref="PipelineAction.Build"/>, <see cref="PipelineAction.Test"/> or <see cref="PipelineAction.Audit"/>.
    /// The editor enforces this; a document edited by hand can still lack it.
    /// </summary>
    public PipelineTool? Tool { get; init; }

    /// <summary>Optional display name.</summary>
    public string? Name { get; init; }

    /// <summary>The custom command; present exactly when the action is <see cref="PipelineAction.Run"/>. Cascade does not verify it.</summary>
    public string? Command { get; init; }
}
