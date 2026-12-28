using System.Text.Json.Serialization;

namespace Cascade.Validation;

/// <summary>One of the designs a project can hold. It is derived from the document and never stored.</summary>
public enum DesignArea
{
    /// <summary>Components, their connections, contracts, technologies and simulation inputs.</summary>
    [JsonStringEnumMemberName("architecture")]
    Architecture,

    /// <summary>The cloud, its services and their connections.</summary>
    [JsonStringEnumMemberName("cloud")]
    Cloud,

    /// <summary>The pipeline's platform, triggers and stages.</summary>
    [JsonStringEnumMemberName("pipeline")]
    Pipeline,
}
