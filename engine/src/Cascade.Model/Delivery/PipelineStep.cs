namespace Cascade.Model;

/// <summary>A pipeline step.</summary>
public sealed record PipelineStep
{
    /// <summary>Step id.</summary>
    public required string Id { get; init; }

    /// <summary>The id of a practice in the pipeline catalog, such as <see cref="PipelineAction.Run"/> for a custom command.</summary>
    public required string Action { get; init; }

    /// <summary>
    /// The build tool; present exactly when the action is <see cref="PipelineAction.SetupRuntime"/>,
    /// <see cref="PipelineAction.Build"/>, <see cref="PipelineAction.Test"/> or <see cref="PipelineAction.Audit"/>.
    /// The editor enforces this; a document edited by hand can still lack it.
    /// </summary>
    public PipelineTool? Tool { get; init; }

    /// <summary>The component an image or deployment step is for.</summary>
    public string? NodeId { get; init; }

    /// <summary>Optional display name; required when the action is <see cref="PipelineAction.Other"/>.</summary>
    public string? Name { get; init; }

    /// <summary>The custom command; present exactly when the action is <see cref="PipelineAction.Run"/>. Cascade does not verify it.</summary>
    public string? Command { get; init; }

    /// <summary>The user's notes.</summary>
    public string? Notes { get; init; }
}
