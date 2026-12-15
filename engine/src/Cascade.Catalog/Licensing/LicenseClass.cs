using System.Text.Json.Serialization;

namespace Cascade.Catalog.Licensing;

/// <summary>How a license affects a project that redistributes the package, ordered from least to most restrictive.</summary>
public enum LicenseClass
{
    /// <summary>Permissive (MIT, Apache-2.0, BSD, PostgreSQL): attribution only.</summary>
    [JsonStringEnumMemberName("permissive")]
    Permissive,

    /// <summary>Weak copyleft (MPL, LGPL, EPL): modified files of the package stay open.</summary>
    [JsonStringEnumMemberName("weak-copyleft")]
    WeakCopyleft,

    /// <summary>Strong copyleft (GPL, AGPL): may extend obligations to the whole program.</summary>
    [JsonStringEnumMemberName("strong-copyleft")]
    StrongCopyleft,

    /// <summary>Proprietary or vendor terms named by a LicenseRef.</summary>
    [JsonStringEnumMemberName("commercial")]
    Commercial,

    /// <summary>Not recognized; must be reviewed before use.</summary>
    [JsonStringEnumMemberName("unknown")]
    Unknown,
}
