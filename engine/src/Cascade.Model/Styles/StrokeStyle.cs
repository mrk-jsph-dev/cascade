using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Line pattern of a border or arrow.</summary>
public enum StrokeStyle
{
    /// <summary>A solid line.</summary>
    [JsonStringEnumMemberName("solid")]
    Solid,

    /// <summary>A dashed line.</summary>
    [JsonStringEnumMemberName("dashed")]
    Dashed,

    /// <summary>A dotted line.</summary>
    [JsonStringEnumMemberName("dotted")]
    Dotted,
}
