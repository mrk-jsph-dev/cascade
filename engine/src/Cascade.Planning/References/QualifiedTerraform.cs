using Cascade.Catalog.Data;
using Cascade.Catalog.Resolution;

namespace Cascade.Planning.References;

/// <summary>
/// Which catalog services the Terraform files cover, and the versions they are written for. Every
/// resource type and argument was checked against the providers' schemas at these versions, with both
/// tools. Changing one means re-running engine/scripts/verify-terraform.sh, which pins the same versions.
/// </summary>
internal static class QualifiedTerraform
{
    /// <summary>
    /// The first version with write-only arguments and ephemeral variables, in Terraform and in OpenTofu;
    /// they keep passwords out of the state.
    /// </summary>
    public const string MinimumVersion = "1.11";

    public const string AwsProviderVersion = "6.75";
    public const string GoogleProviderVersion = "8.12";
    public const string AzureProviderVersion = "5.16";

    /// <summary>The tools that references generated from representative designs are checked with.</summary>
    public const string Validators = "Terraform 1.17.3 or OpenTofu 1.13.13";

    /// <summary>What the files cover on every cloud, for reasons shown to the user.</summary>
    public const string CoveredServices = "containers, PostgreSQL, SQL Server, Valkey or Redis caches, object storage and messaging";

    private static readonly Dictionary<string, TerraformKind> Kinds = new(StringComparer.Ordinal)
    {
        ["aws-ecs-fargate"] = TerraformKind.EcsFargate,
        ["aws-ecs-yarp-alb"] = TerraformKind.EcsFargate,
        ["aws-ecs-express"] = TerraformKind.EcsExpress,
        ["aws-rds-postgresql"] = TerraformKind.RdsPostgreSql,
        ["aws-rds-sqlserver"] = TerraformKind.RdsSqlServer,
        ["aws-elasticache-valkey"] = TerraformKind.ElastiCacheValkey,
        ["amazon-s3"] = TerraformKind.S3Bucket,
        ["amazon-sqs"] = TerraformKind.SqsQueues,
        ["gcp-cloud-run"] = TerraformKind.CloudRunService,
        ["gcp-cloud-run-yarp"] = TerraformKind.CloudRunService,
        ["gcp-cloud-run-worker-pool"] = TerraformKind.CloudRunWorkerPool,
        ["gcp-cloud-sql-postgresql"] = TerraformKind.CloudSqlPostgreSql,
        ["gcp-cloud-sql-sqlserver"] = TerraformKind.CloudSqlSqlServer,
        ["gcp-memorystore-valkey"] = TerraformKind.MemorystoreValkey,
        ["google-cloud-storage"] = TerraformKind.CloudStorageBucket,
        ["gcp-pubsub"] = TerraformKind.PubSubTopics,
        ["azure-container-apps"] = TerraformKind.AzureContainerApp,
        ["azure-container-apps-yarp"] = TerraformKind.AzureContainerApp,
        ["azure-postgresql-flexible"] = TerraformKind.AzurePostgreSql,
        ["azure-sql-database"] = TerraformKind.AzureSqlDatabase,
        ["azure-managed-redis"] = TerraformKind.AzureManagedRedis,
        ["azure-blob-storage"] = TerraformKind.AzureBlobStorage,
        ["azure-service-bus"] = TerraformKind.AzureServiceBus,
    };

    /// <summary>Catalog ids of the services the files cover, in ordinal order.</summary>
    public static IEnumerable<string> MappingIds => Kinds.Keys.Order(StringComparer.Ordinal);

    /// <summary>
    /// What the files create for a component of <paramref name="node"/>'s kind on this service, or null.
    /// AI components are not covered, even on a service that also runs containers.
    /// </summary>
    public static TerraformKind? Kind(string mappingId, Node node) =>
        node is AgentNode or ToolServerNode or ModelGatewayNode ? null : Kinds.TryGetValue(mappingId, out TerraformKind kind) ? kind : null;

    /// <summary>Whether a container runs on it, which needs an HTTP access choice.</summary>
    public static bool IsContainer(TerraformKind kind) =>
        kind is TerraformKind.EcsFargate or TerraformKind.EcsExpress or TerraformKind.CloudRunService or TerraformKind.AzureContainerApp;

    /// <summary>
    /// Whether <paramref name="target"/> offers this service for <paramref name="node"/>, as a suggested
    /// match or as a service of its palette that runs such components.
    /// </summary>
    public static bool Fits(DeliveryTarget target, string mappingId, Node node)
    {
        if (QualifiedHosting.MappingFor(target, mappingId, node) is not null)
        {
            return true;
        }

        CloudServiceEntry? entry = QualifiedHosting.Target(target)?.Services?.FirstOrDefault(s => s.Id == mappingId);
        return entry?.Runs is { } runs && HostingSemantics.Of(node) is { } semantics && runs.Contains(semantics);
    }
}
