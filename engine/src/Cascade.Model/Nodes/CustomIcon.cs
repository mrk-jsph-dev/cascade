using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Generic icons a custom component can use.</summary>
public enum CustomIcon
{
    /// <summary>The "box" icon.</summary>
    [JsonStringEnumMemberName("box")]
    Box,

    /// <summary>The "cpu" icon.</summary>
    [JsonStringEnumMemberName("cpu")]
    Cpu,

    /// <summary>The "database" icon.</summary>
    [JsonStringEnumMemberName("database")]
    Database,

    /// <summary>The "file" icon.</summary>
    [JsonStringEnumMemberName("file")]
    File,

    /// <summary>The "globe" icon.</summary>
    [JsonStringEnumMemberName("globe")]
    Globe,

    /// <summary>The "lock" icon.</summary>
    [JsonStringEnumMemberName("lock")]
    Lock,

    /// <summary>The "search" icon.</summary>
    [JsonStringEnumMemberName("search")]
    Search,

    /// <summary>The "user" icon.</summary>
    [JsonStringEnumMemberName("user")]
    User,

    /// <summary>The "bell" icon.</summary>
    [JsonStringEnumMemberName("bell")]
    Bell,

    /// <summary>The "chart" icon.</summary>
    [JsonStringEnumMemberName("chart")]
    Chart,
}
