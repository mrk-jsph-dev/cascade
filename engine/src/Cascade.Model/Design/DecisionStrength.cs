using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>How binding a decision is for the implementation.</summary>
public enum DecisionStrength
{
    /// <summary>Must be followed.</summary>
    [JsonStringEnumMemberName("required")]
    Required,

    /// <summary>Should be followed unless the repository gives a reason not to.</summary>
    [JsonStringEnumMemberName("recommended")]
    Recommended,

    /// <summary>May be adopted.</summary>
    [JsonStringEnumMemberName("optional")]
    Optional,

    /// <summary>The user's preference among acceptable options.</summary>
    [JsonStringEnumMemberName("preference")]
    Preference,
}
