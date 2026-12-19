using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Whether a technical choice is settled.</summary>
public enum DecisionStatus
{
    /// <summary>The user chose or accepted the value.</summary>
    [JsonStringEnumMemberName("confirmed")]
    Confirmed,

    /// <summary>A value exists but nobody confirmed it.</summary>
    [JsonStringEnumMemberName("proposed")]
    Proposed,

    /// <summary>No value has been chosen.</summary>
    [JsonStringEnumMemberName("unresolved")]
    Unresolved,

    /// <summary>The coding agent decides during planning.</summary>
    [JsonStringEnumMemberName("delegated")]
    Delegated,
}
