using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>HTTP method of an operation trigger.</summary>
public enum HttpVerb
{
    /// <summary>GET.</summary>
    [JsonStringEnumMemberName("GET")]
    Get,

    /// <summary>POST.</summary>
    [JsonStringEnumMemberName("POST")]
    Post,

    /// <summary>PUT.</summary>
    [JsonStringEnumMemberName("PUT")]
    Put,

    /// <summary>PATCH.</summary>
    [JsonStringEnumMemberName("PATCH")]
    Patch,

    /// <summary>DELETE.</summary>
    [JsonStringEnumMemberName("DELETE")]
    Delete,
}
