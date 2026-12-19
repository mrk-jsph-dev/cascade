using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Where a decision's value came from.</summary>
public enum DecisionSource
{
    /// <summary>Entered by the user.</summary>
    [JsonStringEnumMemberName("user")]
    User,

    /// <summary>Carried over from an earlier schema version or another part of the model.</summary>
    [JsonStringEnumMemberName("inherited")]
    Inherited,

    /// <summary>Filled in by Cascade.</summary>
    [JsonStringEnumMemberName("default")]
    Default,

    /// <summary>Suggested by a supported rule.</summary>
    [JsonStringEnumMemberName("recommendation")]
    Recommendation,
}
