using System.Text.Json.Serialization;

namespace Cascade.Planning.Comparison;

/// <summary>What happened to a part of the design between two versions.</summary>
public enum ChangeKind
{
    /// <summary>Only the newer version has it.</summary>
    [JsonStringEnumMemberName("added")]
    Added,

    /// <summary>Only the older version has it.</summary>
    [JsonStringEnumMemberName("removed")]
    Removed,

    /// <summary>Both versions have it, with different content.</summary>
    [JsonStringEnumMemberName("changed")]
    Changed,
}
