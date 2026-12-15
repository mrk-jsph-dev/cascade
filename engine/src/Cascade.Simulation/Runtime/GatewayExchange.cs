namespace Cascade.Simulation.Runtime;

/// <summary>A request a gateway is forwarding: the inbound call to answer and the gateway epoch it belongs to.</summary>
internal sealed record GatewayExchange(NodeState Gateway, Call Inbound, int InboundToken, int Epoch, long ReceivedAt);
