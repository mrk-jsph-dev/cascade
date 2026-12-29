namespace Cascade.Validation;

/// <summary>
/// Names of the editor commands that fixes refer to. They form a contract with the web app's fix
/// handlers (apps/web/app/studio/fixes.ts); add names, never rename them. Names of retired fixes
/// (the scaffold's implementation, profile, package-pin, deployment-target and catalog-version fixes,
/// and the simulation's retry, timeout, replica, capacity and traffic fixes) are not reused.
/// </summary>
public static class FixCommands
{
    /// <summary>Arguments: nodeId, operationId, stepIndex, delivery.</summary>
    public const string SetPublishDelivery = "setPublishDelivery";

    /// <summary>Arguments: edgeId, idempotency.</summary>
    public const string SetConsumeIdempotency = "setConsumeIdempotency";

    /// <summary>Arguments: nodeId, channelId, deadLetter.</summary>
    public const string SetChannelDeadLetter = "setChannelDeadLetter";

    /// <summary>Arguments: edgeId. Adds an operation on the consumer that handles the channel's messages.</summary>
    public const string AddMessageHandler = "addMessageHandler";
}
