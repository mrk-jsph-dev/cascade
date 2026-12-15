using System.Text.Json.Serialization;

namespace Cascade.Catalog.Resolution;

/// <summary>Where an effective choice for a component comes from.</summary>
public enum Provenance
{
    /// <summary>The catalog default; nothing in the document chooses it.</summary>
    [JsonStringEnumMemberName("default")]
    Default,

    /// <summary>The document's global profile.</summary>
    [JsonStringEnumMemberName("inherited")]
    Inherited,

    /// <summary>An override on the component.</summary>
    [JsonStringEnumMemberName("overridden")]
    Overridden,
}
