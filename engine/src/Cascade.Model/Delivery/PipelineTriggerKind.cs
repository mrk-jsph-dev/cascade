using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>What starts a pipeline.</summary>
public enum PipelineTriggerKind
{
    /// <summary>A change is offered for review.</summary>
    [JsonStringEnumMemberName("change-proposed")]
    ChangeProposed,

    /// <summary>Commits reach a branch.</summary>
    [JsonStringEnumMemberName("branch-updated")]
    BranchUpdated,

    /// <summary>A version tag is added.</summary>
    [JsonStringEnumMemberName("tag-created")]
    TagCreated,

    /// <summary>Set times.</summary>
    [JsonStringEnumMemberName("schedule")]
    Schedule,

    /// <summary>A person starts it.</summary>
    [JsonStringEnumMemberName("manual")]
    Manual,
}
