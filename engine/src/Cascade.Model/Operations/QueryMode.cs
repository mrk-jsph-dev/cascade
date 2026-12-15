using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Whether a query step reads or writes.</summary>
public enum QueryMode
{
    /// <summary>Reads data.</summary>
    [JsonStringEnumMemberName("read")]
    Read,

    /// <summary>Writes data.</summary>
    [JsonStringEnumMemberName("write")]
    Write,
}
