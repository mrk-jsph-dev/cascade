using System.Text.Json.Serialization;

namespace Cascade.Planning.Readiness;

/// <summary>Why an item is still open.</summary>
public enum OpenItemState
{
    /// <summary>Nothing has been chosen.</summary>
    [JsonStringEnumMemberName("unresolved")]
    Unresolved,

    /// <summary>A value exists that the user has not confirmed.</summary>
    [JsonStringEnumMemberName("unconfirmed")]
    Unconfirmed,

    /// <summary>A connection whose meaning has not been chosen.</summary>
    [JsonStringEnumMemberName("draft")]
    Draft,
}
