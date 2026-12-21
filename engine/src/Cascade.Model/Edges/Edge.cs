using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>A connection between two components. The kind determines its endpoints and spec.</summary>
[JsonPolymorphic(TypeDiscriminatorPropertyName = "kind", UnknownDerivedTypeHandling = JsonUnknownDerivedTypeHandling.FailSerialization)]
[JsonDerivedType(typeof(HttpEdge), "http")]
[JsonDerivedType(typeof(PublishEdge), "publish")]
[JsonDerivedType(typeof(ConsumeEdge), "consume")]
[JsonDerivedType(typeof(PersistenceEdge), "persistence")]
[JsonDerivedType(typeof(CacheEdge), "cache")]
[JsonDerivedType(typeof(DraftEdge), "draft")]
[JsonDerivedType(typeof(UsesEdge), "uses")]
public abstract record Edge
{
    /// <summary>Edge id.</summary>
    [JsonPropertyOrder(-1)]
    public required string Id { get; init; }
}
