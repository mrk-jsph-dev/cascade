using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>How a measured value is compared with a quality target.</summary>
public enum TargetComparator
{
    /// <summary>The measured value must not exceed the target.</summary>
    [JsonStringEnumMemberName("at-most")]
    AtMost,

    /// <summary>The measured value must reach at least the target.</summary>
    [JsonStringEnumMemberName("at-least")]
    AtLeast,

    /// <summary>The measured value must equal the target.</summary>
    [JsonStringEnumMemberName("equals")]
    EqualTo,
}
