namespace Cascade.Generation.Ir;

/// <summary>Token-bucket rate limit of the gateway: refill per second and bucket size.</summary>
internal sealed record GatewayRateLimitIr(int PermitsPerSecond, int Burst);
