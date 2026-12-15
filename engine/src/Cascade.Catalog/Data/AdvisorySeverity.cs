using System.Text.Json.Serialization;

namespace Cascade.Catalog.Data;

/// <summary>Severity of a security advisory, as published by GitHub Advisory Database.</summary>
public enum AdvisorySeverity
{
    /// <summary>Low.</summary>
    [JsonStringEnumMemberName("low")]
    Low,

    /// <summary>Moderate.</summary>
    [JsonStringEnumMemberName("moderate")]
    Moderate,

    /// <summary>High.</summary>
    [JsonStringEnumMemberName("high")]
    High,

    /// <summary>Critical.</summary>
    [JsonStringEnumMemberName("critical")]
    Critical,
}
