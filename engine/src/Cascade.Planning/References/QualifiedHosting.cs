using Cascade.Catalog;
using Cascade.Catalog.Data;

namespace Cascade.Planning.References;

/// <summary>Azure services the Bicep reference template is qualified for.</summary>
internal enum HostingKind
{
    ContainerApp,
    PostgreSqlFlexibleServer,
    ServiceBusNamespace,
}

/// <summary>
/// The qualified reference set: which provider-catalog mappings the Bicep template emits, the API
/// version of each resource type, and the pinned actions the workflow uses. Every value was checked
/// against the resource types bundled with Bicep CLI 0.49.2 (`bicep build` and `bicep lint` with
/// `use-recent-api-versions`) and the actions' release tags.
/// Changing one means re-running engine/scripts/verify-delivery.sh.
/// </summary>
internal static class QualifiedHosting
{
    public const string ContainerAppsApiVersion = "2026-07-01";
    public const string LogAnalyticsApiVersion = "2026-03-01";
    public const string PostgreSqlApiVersion = "2025-08-01";
    public const string ServiceBusApiVersion = "2026-01-01";

    public const string CheckoutAction = "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1";
    public const string SetupDotnetAction = "actions/setup-dotnet@0f4a354dd5547a28c70b7853dbd95d5b67886e73 # v6.1.0";
    public const string AzureLoginAction = "azure/login@dd104cccd42cbd608de2c6d3d0c5822097a29b4e # v3.1.1";

    /// <summary>The SDK band the setup step installs; Cascade's .NET catalog targets .NET 10.</summary>
    public const string DotnetVersion = "10.0.x";

    private static readonly Dictionary<string, HostingKind> Kinds = new(StringComparer.Ordinal)
    {
        ["azure-container-apps"] = HostingKind.ContainerApp,
        ["azure-container-apps-yarp"] = HostingKind.ContainerApp,
        ["azure-postgresql-flexible"] = HostingKind.PostgreSqlFlexibleServer,
        ["azure-service-bus"] = HostingKind.ServiceBusNamespace,
    };

    /// <summary>Provider-catalog mapping ids the template covers, in ordinal order.</summary>
    public static IEnumerable<string> MappingIds => Kinds.Keys.Order(StringComparer.Ordinal);

    /// <summary>The qualified kind of <paramref name="mappingId"/>, or null when the template does not cover it.</summary>
    public static HostingKind? Kind(string mappingId) => Kinds.TryGetValue(mappingId, out HostingKind kind) ? kind : null;

    /// <summary>Names of the services the template covers, for reasons shown to the user.</summary>
    public const string CoveredServices = "Container Apps, Azure Database for PostgreSQL Flexible Server and Service Bus";

    /// <summary>
    /// The provider-catalog semantics of <paramref name="node"/>, or null for components that are not
    /// hosted (traffic sources and external systems).
    /// </summary>
    public static string? Semantics(Node node) => node switch
    {
        ServiceNode => "service",
        WorkerNode => "worker",
        GatewayNode => "gateway",
        BrokerNode => "broker",
        DatabaseNode { Spec.Family: DatabaseFamily.PostgreSql } => "database:postgresql",
        DatabaseNode { Spec.Family: DatabaseFamily.SqlServer } => "database:sqlserver",
        CacheNode { Spec.Family: CacheFamily.RedisCompatible } => "cache:redis-compatible",
        _ => null,
    };

    /// <summary>The catalog mapping of <paramref name="target"/> with this id, or null.</summary>
    public static ProviderMapping? Mapping(DeliveryTarget target, string mappingId) =>
        Target(target)?.Mappings.FirstOrDefault(m => m.MappingId == mappingId);

    /// <summary>
    /// The catalog mapping with this id offered for <paramref name="node"/>'s semantics, or null. One
    /// mapping id can serve several semantics (Container Apps hosts services and workers).
    /// </summary>
    public static ProviderMapping? MappingFor(DeliveryTarget target, string mappingId, Node node) =>
        Semantics(node) is { } semantics ? Target(target)?.Mappings.FirstOrDefault(m => m.MappingId == mappingId && m.Semantics == semantics) : null;

    private static DeploymentTargetEntry? Target(DeliveryTarget target) => target switch
    {
        DeliveryTarget.Azure => CatalogSet.Embedded.Providers.FindTarget("azure"),
        _ => null,
    };
}
