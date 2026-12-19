using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>The kind of element a design item applies to.</summary>
public enum ScopeLevel
{
    /// <summary>The whole system.</summary>
    [JsonStringEnumMemberName("system")]
    System,

    /// <summary>One application in the design.</summary>
    [JsonStringEnumMemberName("application")]
    Application,

    /// <summary>One component (node).</summary>
    [JsonStringEnumMemberName("component")]
    Component,

    /// <summary>One connection (edge).</summary>
    [JsonStringEnumMemberName("connection")]
    Connection,
}
