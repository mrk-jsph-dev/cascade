using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>How a published message leaves the publishing operation.</summary>
public enum PublishDelivery
{
    /// <summary>Sent to the broker directly after the operation's work.</summary>
    [JsonStringEnumMemberName("direct")]
    Direct,

    /// <summary>
    /// Stored in the same database transaction as the operation's writes and relayed to the broker
    /// afterwards.
    /// </summary>
    [JsonStringEnumMemberName("transactional-outbox")]
    TransactionalOutbox,
}
