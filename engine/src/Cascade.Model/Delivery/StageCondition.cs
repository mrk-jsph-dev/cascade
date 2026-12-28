using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>When a stage runs, other than after the stages it waits for succeeded.</summary>
public enum StageCondition
{
    /// <summary>Only after a stage it waits for failed.</summary>
    [JsonStringEnumMemberName("failure")]
    Failure,

    /// <summary>Whether or not the stages it waits for succeeded.</summary>
    [JsonStringEnumMemberName("always")]
    Always,
}
