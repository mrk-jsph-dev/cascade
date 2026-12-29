using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Kinds of annotation.</summary>
public enum AnnotationShape
{
    /// <summary>A rectangle.</summary>
    [JsonStringEnumMemberName("rectangle")]
    Rectangle,

    /// <summary>An ellipse.</summary>
    [JsonStringEnumMemberName("ellipse")]
    Ellipse,

    /// <summary>A diamond.</summary>
    [JsonStringEnumMemberName("diamond")]
    Diamond,

    /// <summary>Free-standing text.</summary>
    [JsonStringEnumMemberName("text")]
    Text,

    /// <summary>A sticky note.</summary>
    [JsonStringEnumMemberName("note")]
    Note,

    /// <summary>A freeform arrow.</summary>
    [JsonStringEnumMemberName("arrow")]
    Arrow,

    /// <summary>A pen stroke.</summary>
    [JsonStringEnumMemberName("draw")]
    Draw,
}
