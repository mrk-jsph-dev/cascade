namespace Cascade.Planning.References;

/// <summary>What the Terraform files create for a component.</summary>
internal enum TerraformKind
{
    EcsFargate,
    EcsExpress,
    RdsPostgreSql,
    RdsSqlServer,
    ElastiCacheValkey,
    S3Bucket,
    SqsQueues,
    CloudRunService,
    CloudRunWorkerPool,
    CloudSqlPostgreSql,
    CloudSqlSqlServer,
    MemorystoreValkey,
    CloudStorageBucket,
    PubSubTopics,
    AzureContainerApp,
    AzurePostgreSql,
    AzureSqlDatabase,
    AzureManagedRedis,
    AzureBlobStorage,
    AzureServiceBus,
}
