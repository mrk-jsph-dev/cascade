using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>What a page holds.</summary>
public enum PageKind
{
    /// <summary>Components and connections, with optional annotations.</summary>
    [JsonStringEnumMemberName("architecture")]
    Architecture,

    /// <summary>Annotations only; never part of readiness checks or simulation.</summary>
    [JsonStringEnumMemberName("planning")]
    Planning,

    /// <summary>Shows cloud services and the connections between them.</summary>
    [JsonStringEnumMemberName("cloud")]
    Cloud,

    /// <summary>Shows pipeline stages and what each waits for.</summary>
    [JsonStringEnumMemberName("pipeline")]
    Pipeline,
}
