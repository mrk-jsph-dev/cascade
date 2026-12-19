using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Lifecycle state of a recorded architecture decision.</summary>
public enum DesignDecisionStatus
{
    /// <summary>Under consideration.</summary>
    [JsonStringEnumMemberName("proposed")]
    Proposed,

    /// <summary>In effect.</summary>
    [JsonStringEnumMemberName("accepted")]
    Accepted,

    /// <summary>Replaced by a later decision.</summary>
    [JsonStringEnumMemberName("superseded")]
    Superseded,
}
