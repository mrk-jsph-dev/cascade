using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>What an arrow end can be attached to.</summary>
public enum ArrowTargetKind
{
    /// <summary>A component shown on the arrow's page.</summary>
    [JsonStringEnumMemberName("component")]
    Component,

    /// <summary>A box shape (rectangle, ellipse, diamond, text or note) on the arrow's page.</summary>
    [JsonStringEnumMemberName("shape")]
    Shape,

    /// <summary>A cloud service shown on the arrow's page.</summary>
    [JsonStringEnumMemberName("service")]
    Service,

    /// <summary>A pipeline stage shown on the arrow's page.</summary>
    [JsonStringEnumMemberName("stage")]
    Stage,

    /// <summary>A group shown on the arrow's page: its card while it is closed, its frame otherwise.</summary>
    [JsonStringEnumMemberName("group")]
    Group,
}
