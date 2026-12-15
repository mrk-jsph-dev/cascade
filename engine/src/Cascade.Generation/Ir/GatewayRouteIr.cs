namespace Cascade.Generation.Ir;

/// <summary>A YARP route forwarding one operation of a service.</summary>
internal sealed record GatewayRouteIr(string RouteId, string ClusterId, string Path, string Verb);
