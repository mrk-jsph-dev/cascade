using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Horizontal text alignment.</summary>
public enum TextAlign
{
    /// <summary>Left.</summary>
    [JsonStringEnumMemberName("left")]
    Left,

    /// <summary>Centred.</summary>
    [JsonStringEnumMemberName("center")]
    Center,

    /// <summary>Right.</summary>
    [JsonStringEnumMemberName("right")]
    Right,
}
