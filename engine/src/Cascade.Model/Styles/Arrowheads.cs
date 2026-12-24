using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Which ends of an arrow carry a head.</summary>
public enum Arrowheads
{
    /// <summary>No heads.</summary>
    [JsonStringEnumMemberName("none")]
    None,

    /// <summary>A head at the end.</summary>
    [JsonStringEnumMemberName("end")]
    End,

    /// <summary>Heads at both ends.</summary>
    [JsonStringEnumMemberName("both")]
    Both,
}
