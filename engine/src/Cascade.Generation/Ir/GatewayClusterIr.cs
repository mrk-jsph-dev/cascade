namespace Cascade.Generation.Ir;

/// <summary>A YARP cluster: one service reached over the Compose network.</summary>
/// <param name="ClusterId">Cluster key; the service slug.</param>
/// <param name="Address">Destination address.</param>
/// <param name="ActivityTimeoutMs">Request activity timeout from the gateway's http edge.</param>
internal sealed record GatewayClusterIr(string ClusterId, string Address, int ActivityTimeoutMs);
