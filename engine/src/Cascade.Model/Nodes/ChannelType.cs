using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Kind of broker channel.</summary>
public enum ChannelType
{
    /// <summary>Each message is delivered to one consumer.</summary>
    [JsonStringEnumMemberName("queue")]
    Queue,

    /// <summary>Each message is delivered to every subscription.</summary>
    [JsonStringEnumMemberName("topic")]
    Topic,
}
