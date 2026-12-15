using System.Text.Json.Serialization;

namespace Cascade.Catalog.Practices;

/// <summary>Whether generated output must or must not follow a practice.</summary>
public enum PracticeKind
{
    /// <summary>Generated output must follow it.</summary>
    [JsonStringEnumMemberName("required")]
    Required,

    /// <summary>Generated output must not contain it.</summary>
    [JsonStringEnumMemberName("forbidden")]
    Forbidden,
}
