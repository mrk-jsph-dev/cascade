using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Line weight of a border or arrow.</summary>
public enum StrokeWidth
{
    /// <summary>Thin.</summary>
    [JsonStringEnumMemberName("thin")]
    Thin,

    /// <summary>Medium.</summary>
    [JsonStringEnumMemberName("medium")]
    Medium,

    /// <summary>Thick.</summary>
    [JsonStringEnumMemberName("thick")]
    Thick,
}
