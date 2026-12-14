using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>One step of an operation, performed over an edge from the operation's node.</summary>
[JsonPolymorphic(TypeDiscriminatorPropertyName = "type", UnknownDerivedTypeHandling = JsonUnknownDerivedTypeHandling.FailSerialization)]
[JsonDerivedType(typeof(CallStep), "call")]
[JsonDerivedType(typeof(PublishStep), "publish")]
[JsonDerivedType(typeof(QueryStep), "query")]
[JsonDerivedType(typeof(CacheGetStep), "cacheGet")]
[JsonDerivedType(typeof(CacheSetStep), "cacheSet")]
public abstract record OperationStep
{
    /// <summary>Edge the step uses.</summary>
    [JsonPropertyOrder(-1)]
    public required string EdgeId { get; init; }
}
