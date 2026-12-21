using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Purpose of a deployment environment.</summary>
public enum EnvironmentKind
{
    /// <summary>Day-to-day development.</summary>
    [JsonStringEnumMemberName("development")]
    Development,

    /// <summary>Automated or manual testing.</summary>
    [JsonStringEnumMemberName("test")]
    Test,

    /// <summary>Pre-production verification.</summary>
    [JsonStringEnumMemberName("staging")]
    Staging,

    /// <summary>Live traffic.</summary>
    [JsonStringEnumMemberName("production")]
    Production,
}
