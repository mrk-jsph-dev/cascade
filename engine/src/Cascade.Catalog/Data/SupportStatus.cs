using System.Text.Json.Serialization;

namespace Cascade.Catalog.Data;

/// <summary>Whether an adapter, option, framework or deployment target can be selected.</summary>
public enum SupportStatus
{
    /// <summary>Generated and verified in CI.</summary>
    [JsonStringEnumMemberName("supported")]
    Supported,

    /// <summary>Planned; shown but not selectable.</summary>
    [JsonStringEnumMemberName("roadmap")]
    Roadmap,

    /// <summary>Not selectable, for the stated reason.</summary>
    [JsonStringEnumMemberName("blocked")]
    Blocked,

    /// <summary>Supported and the default choice.</summary>
    [JsonStringEnumMemberName("recommended")]
    Recommended,
}
