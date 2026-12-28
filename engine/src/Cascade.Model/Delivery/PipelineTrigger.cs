namespace Cascade.Model;

/// <summary>Something that starts the pipeline; a pipeline has at most one of each kind.</summary>
public sealed record PipelineTrigger
{
    /// <summary>What starts it.</summary>
    public required PipelineTriggerKind Kind { get; init; }

    /// <summary>Branches it is limited to: those a change is proposed for, or those updated.</summary>
    public IReadOnlyList<string>? Branches { get; init; }

    /// <summary>Tags it is limited to.</summary>
    public IReadOnlyList<string>? Tags { get; init; }

    /// <summary>Five cron fields in UTC; present exactly on a schedule trigger.</summary>
    public string? Schedule { get; init; }
}
