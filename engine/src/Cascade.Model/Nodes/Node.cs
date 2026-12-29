using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>
/// A component on the canvas. The kind determines the shape of its spec and of
/// <c>sim</c>, the parameters of the former simulation in older documents.
/// </summary>
[JsonPolymorphic(TypeDiscriminatorPropertyName = "kind", UnknownDerivedTypeHandling = JsonUnknownDerivedTypeHandling.FailSerialization)]
[JsonDerivedType(typeof(TrafficSourceNode), "trafficSource")]
[JsonDerivedType(typeof(GatewayNode), "gateway")]
[JsonDerivedType(typeof(ServiceNode), "service")]
[JsonDerivedType(typeof(WorkerNode), "worker")]
[JsonDerivedType(typeof(BrokerNode), "broker")]
[JsonDerivedType(typeof(DatabaseNode), "database")]
[JsonDerivedType(typeof(CacheNode), "cache")]
[JsonDerivedType(typeof(ExternalNode), "external")]
[JsonDerivedType(typeof(WebAppNode), "webApp")]
[JsonDerivedType(typeof(MobileAppNode), "mobileApp")]
[JsonDerivedType(typeof(FunctionNode), "function")]
[JsonDerivedType(typeof(IdentityProviderNode), "identityProvider")]
[JsonDerivedType(typeof(ObjectStorageNode), "objectStorage")]
[JsonDerivedType(typeof(CdnNode), "cdn")]
[JsonDerivedType(typeof(ModelProviderNode), "modelProvider")]
[JsonDerivedType(typeof(ModelGatewayNode), "modelGateway")]
[JsonDerivedType(typeof(VectorIndexNode), "vectorIndex")]
[JsonDerivedType(typeof(AgentNode), "agent")]
[JsonDerivedType(typeof(ToolServerNode), "toolServer")]
[JsonDerivedType(typeof(CustomNode), "custom")]
public abstract record Node
{
    /// <summary>Node id.</summary>
    [JsonPropertyOrder(-1)]
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    [JsonPropertyOrder(-1)]
    public required string Name { get; init; }

    /// <summary>Kebab-case name from which generated identifiers are derived.</summary>
    [JsonPropertyOrder(-1)]
    public required string Slug { get; init; }

    /// <summary>Group the node belongs to, if any.</summary>
    [JsonPropertyOrder(-1)]
    public string? GroupId { get; init; }

    /// <summary>Named color, or null for the kind's default. Visual only.</summary>
    [JsonPropertyOrder(-1)]
    public ColorToken? Color { get; init; }

    /// <summary>How the name is drawn, or null for the default. Visual only.</summary>
    [JsonPropertyOrder(-1)]
    public LabelStyle? Style { get; init; }
}
