using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>What a full channel does with a new message.</summary>
public enum ChannelOverflow
{
    /// <summary>The new message is rejected.</summary>
    [JsonStringEnumMemberName("reject")]
    Reject,

    /// <summary>The oldest waiting message is discarded.</summary>
    [JsonStringEnumMemberName("drop-oldest")]
    DropOldest,
}
