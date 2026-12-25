using Cascade.Model;

namespace Cascade.Catalog.Resolution;

/// <summary>What a component needs from a host, as the provider catalog's mappings name it.</summary>
public static class HostingSemantics
{
    /// <summary>The key of <paramref name="node"/>, or null for components nobody hosts (traffic sources and external systems).</summary>
    public static string? Of(Node node) => node switch
    {
        ServiceNode => "service",
        WorkerNode => "worker",
        GatewayNode => "gateway",
        FunctionNode => "function",
        BrokerNode => "broker",
        DatabaseNode { Spec.Family: DatabaseFamily.PostgreSql } => "database:postgresql",
        DatabaseNode { Spec.Family: DatabaseFamily.SqlServer } => "database:sqlserver",
        CacheNode { Spec.Family: CacheFamily.RedisCompatible } => "cache:redis-compatible",
        ObjectStorageNode => "objectStorage",
        WebAppNode => "webApp",
        MobileAppNode => "mobileApp",
        CdnNode => "cdn",
        IdentityProviderNode => "identityProvider",
        ModelProviderNode => "modelProvider",
        ModelGatewayNode => "modelGateway",
        VectorIndexNode => "vectorIndex",
        AgentNode => "agent",
        ToolServerNode => "toolServer",
        CustomNode => "custom",
        _ => null,
    };
}
