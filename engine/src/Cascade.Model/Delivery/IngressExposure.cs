using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>HTTP reachability of container hosting.</summary>
public enum IngressExposure
{
    /// <summary>Reachable from the internet.</summary>
    [JsonStringEnumMemberName("external")]
    External,

    /// <summary>Reachable only from the same environment.</summary>
    [JsonStringEnumMemberName("internal")]
    Internal,

    /// <summary>No HTTP ingress.</summary>
    [JsonStringEnumMemberName("none")]
    None,
}
