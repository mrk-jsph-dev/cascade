using System.Text.Json.Serialization;

namespace Cascade.Validation;

/// <summary>How strongly an issue affects simulation and generation.</summary>
public enum IssueSeverity
{
    /// <summary>Blocks the step the rule's scope belongs to (simulation or generation).</summary>
    [JsonStringEnumMemberName("error")]
    Error,

    /// <summary>Allowed, but the result is likely wrong or unsafe; explains a limitation.</summary>
    [JsonStringEnumMemberName("warning")]
    Warning,

    /// <summary>Informational hint.</summary>
    [JsonStringEnumMemberName("info")]
    Info,
}
