using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Delivery guarantee of a broker.</summary>
public enum BrokerDelivery
{
    /// <summary>Every message is delivered one or more times.</summary>
    [JsonStringEnumMemberName("at-least-once")]
    AtLeastOnce,
}
