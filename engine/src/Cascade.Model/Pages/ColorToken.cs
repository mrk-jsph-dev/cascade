using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>
/// One of Cascade's named colors. On a component, null means its kind's default color. Color is
/// never the only signal: the kind icon and label stay.
/// </summary>
public enum ColorToken
{
    /// <summary>Slate gray.</summary>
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
