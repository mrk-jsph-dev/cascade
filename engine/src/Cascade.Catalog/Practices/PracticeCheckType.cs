using System.Text.Json.Serialization;

namespace Cascade.Catalog.Practices;

/// <summary>How a practice is verified.</summary>
public enum PracticeCheckType
{
    /// <summary>The pattern must not match any selected file.</summary>
    [JsonStringEnumMemberName("forbidden-pattern")]
    ForbiddenPattern,

    /// <summary>The pattern must match at least one selected file.</summary>
    [JsonStringEnumMemberName("required-pattern")]
    RequiredPattern,

    /// <summary>Verified by a command in the generated-project CI matrix, not by the scanner.</summary>
    [JsonStringEnumMemberName("ci")]
    Ci,
}
