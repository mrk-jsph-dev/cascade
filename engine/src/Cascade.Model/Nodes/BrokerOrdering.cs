using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Ordering guarantee of a broker.</summary>
public enum BrokerOrdering
{
    /// <summary>No ordering guarantee.</summary>
    [JsonStringEnumMemberName("none")]
    None,

    /// <summary>Messages with the same key are delivered in publish order.</summary>
    [JsonStringEnumMemberName("per-key")]
    PerKey,
}
