using System.Text.Json.Serialization;

namespace Cascade.Catalog.Data;

/// <summary>Verification state of one package version.</summary>
public enum VersionStatus
{
    /// <summary>Verified by the generated-project CI matrix and used by default.</summary>
    [JsonStringEnumMemberName("recommended")]
    Recommended,

    /// <summary>Verified by the generated-project CI matrix.</summary>
    [JsonStringEnumMemberName("tested")]
    Tested,

    /// <summary>Published, but not yet verified by the CI matrix.</summary>
    [JsonStringEnumMemberName("untested")]
    Untested,

    /// <summary>Must not be used: deprecated, vulnerable or incompatible.</summary>
    [JsonStringEnumMemberName("blocked")]
    Blocked,
}
