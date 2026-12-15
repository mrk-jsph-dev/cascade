namespace Cascade.Validation;

/// <summary>
/// Names of the editor commands that fixes refer to. They form a contract with the web app's fix
/// handlers (apps/web/app/studio/fixes.ts); add names, never rename them.
/// </summary>
public static class FixCommands
{
    /// <summary>Arguments: nodeId, operationId, stepIndex, delivery.</summary>
    public const string SetPublishDelivery = "setPublishDelivery";

    /// <summary>Arguments: edgeId, idempotency.</summary>
    public const string SetConsumeIdempotency = "setConsumeIdempotency";

    /// <summary>Arguments: nodeId, channelId, deadLetter.</summary>
    public const string SetChannelDeadLetter = "setChannelDeadLetter";

    /// <summary>Arguments: nodeId. Applies 3 attempts, exponential backoff 100–2000 ms with jitter.</summary>
    public const string ApplyRecommendedRetry = "applyRecommendedRetry";

    /// <summary>Arguments: edgeId, timeoutMs.</summary>
    public const string SetEdgeTimeout = "setEdgeTimeout";

    /// <summary>Arguments: nodeId, enabled.</summary>
    public const string SetRetryEnabled = "setRetryEnabled";

    /// <summary>Arguments: nodeId, enabled.</summary>
    public const string SetCircuitBreakerEnabled = "setCircuitBreakerEnabled";

    /// <summary>Arguments: nodeId, replicas.</summary>
    public const string SetReplicas = "setReplicas";

    /// <summary>Arguments: nodeId, queueCapacity.</summary>
    public const string SetQueueCapacity = "setQueueCapacity";

    /// <summary>Arguments: nodeId, channelId, capacity.</summary>
    public const string SetChannelCapacity = "setChannelCapacity";

    /// <summary>Arguments: nodeId, ttlMs.</summary>
    public const string SetCacheTtl = "setCacheTtl";

    /// <summary>Arguments: edgeId. Adds an operation on the consumer that handles the channel's messages.</summary>
    public const string AddMessageHandler = "addMessageHandler";

    /// <summary>Arguments: scenarioId. Adds a constant-rate traffic profile for the first traffic source.</summary>
    public const string AddScenarioTraffic = "addScenarioTraffic";

    /// <summary>Arguments: scope (global or a node id), category, option.</summary>
    public const string SetImplementationOption = "setImplementationOption";

    /// <summary>Arguments: nodeId, category. Removes the node's override of one category.</summary>
    public const string ClearOverrideOption = "clearOverrideOption";

    /// <summary>Arguments: profileId, scope (global or a node id). Sets every relevant category to the profile's option.</summary>
    public const string ApplyProfile = "applyProfile";

    /// <summary>Arguments: scope (global or a node id), packageId, version.</summary>
    public const string SetPackagePin = "setPackagePin";

    /// <summary>Arguments: scope (global or a node id), packageId.</summary>
    public const string RemovePackagePin = "removePackagePin";

    /// <summary>Arguments: target.</summary>
    public const string SetDeploymentTarget = "setDeploymentTarget";

    /// <summary>Arguments: version.</summary>
    public const string SetCatalogVersion = "setCatalogVersion";
}
