using System.Text.Json.Serialization;

namespace Cascade.Validation;

/// <summary>How strongly an issue affects the plan package.</summary>
public enum IssueSeverity
{
    /// <summary>Blocks the plan package.</summary>
    [JsonStringEnumMemberName("error")]
    Error,

    /// <summary>Allowed, but the result is likely wrong or unsafe; explains a limitation.</summary>
    [JsonStringEnumMemberName("warning")]
    Warning,

    /// <summary>Informational hint.</summary>
    [JsonStringEnumMemberName("info")]
    Info,
}
