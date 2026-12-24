using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Typeface of a label or a shape's text.</summary>
public enum FontFamily
{
    /// <summary>The app's sans-serif face; generic sans-serif in exported images.</summary>
    [JsonStringEnumMemberName("sans")]
    Sans,

    /// <summary>A serif face.</summary>
    [JsonStringEnumMemberName("serif")]
    Serif,

    /// <summary>A monospaced face.</summary>
    [JsonStringEnumMemberName("mono")]
    Mono,
}
