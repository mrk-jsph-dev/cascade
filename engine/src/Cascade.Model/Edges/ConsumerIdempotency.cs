using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>How a consumer handles redelivered messages.</summary>
public enum ConsumerIdempotency
{
    /// <summary>Every delivery is processed.</summary>
    [JsonStringEnumMemberName("none")]
    None,

    /// <summary>Processed message ids are recorded and repeats are skipped.</summary>
    [JsonStringEnumMemberName("inbox")]
    Inbox,
}
