using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>A background: none, or one of the named colors.</summary>
public enum FillColor
{
    /// <summary>Transparent.</summary>
    [JsonStringEnumMemberName("none")]
    None,

    /// <summary>Slate.</summary>
    [JsonStringEnumMemberName("slate")]
    Slate,

    /// <summary>Green.</summary>
    [JsonStringEnumMemberName("green")]
    Green,

    /// <summary>Blue.</summary>
    [JsonStringEnumMemberName("blue")]
    Blue,

    /// <summary>Amber.</summary>
    [JsonStringEnumMemberName("amber")]
    Amber,

    /// <summary>Red.</summary>
    [JsonStringEnumMemberName("red")]
    Red,

    /// <summary>Violet.</summary>
    [JsonStringEnumMemberName("violet")]
    Violet,

    /// <summary>Orange.</summary>
    [JsonStringEnumMemberName("orange")]
    Orange,

    /// <summary>Lime.</summary>
    [JsonStringEnumMemberName("lime")]
    Lime,

    /// <summary>Teal.</summary>
    [JsonStringEnumMemberName("teal")]
    Teal,

    /// <summary>Cyan.</summary>
    [JsonStringEnumMemberName("cyan")]
    Cyan,

    /// <summary>Indigo.</summary>
    [JsonStringEnumMemberName("indigo")]
    Indigo,

    /// <summary>Pink.</summary>
    [JsonStringEnumMemberName("pink")]
    Pink,
}
