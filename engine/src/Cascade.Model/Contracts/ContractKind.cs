using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Role of a contract.</summary>
public enum ContractKind
{
    /// <summary>Body of an HTTP request.</summary>
    [JsonStringEnumMemberName("request")]
    Request,

    /// <summary>Body of an HTTP response.</summary>
    [JsonStringEnumMemberName("response")]
    Response,

    /// <summary>Payload of a broker message.</summary>
    [JsonStringEnumMemberName("message")]
    Message,

    /// <summary>Shape referenced by other contracts.</summary>
    [JsonStringEnumMemberName("entity")]
    Entity,
}
