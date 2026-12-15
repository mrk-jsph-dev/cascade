using System.Diagnostics.CodeAnalysis;
using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Type of a contract field.</summary>
[SuppressMessage("Naming", "CA1720:Identifier contains type name", Justification = "Members mirror the field type names of the document format.")]
public enum FieldType
{
    /// <summary>Text.</summary>
    [JsonStringEnumMemberName("string")]
    String,

    /// <summary>32-bit integer.</summary>
    [JsonStringEnumMemberName("int")]
    Int,

    /// <summary>64-bit integer.</summary>
    [JsonStringEnumMemberName("long")]
    Long,

    /// <summary>Decimal number.</summary>
    [JsonStringEnumMemberName("decimal")]
    Decimal,

    /// <summary>Boolean.</summary>
    [JsonStringEnumMemberName("bool")]
    Bool,

    /// <summary>Instant in time.</summary>
    [JsonStringEnumMemberName("datetime")]
    DateTime,

    /// <summary>UUID.</summary>
    [JsonStringEnumMemberName("guid")]
    Guid,

    /// <summary>Another contract, named by the field's RefContractId.</summary>
    [JsonStringEnumMemberName("ref")]
    Ref,
}
