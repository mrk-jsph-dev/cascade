using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>A failure injected for a time window. Times are milliseconds from the start of the run.</summary>
[JsonPolymorphic(TypeDiscriminatorPropertyName = "type", UnknownDerivedTypeHandling = JsonUnknownDerivedTypeHandling.FailSerialization)]
[JsonDerivedType(typeof(CrashFault), "crash")]
[JsonDerivedType(typeof(LatencyFault), "latency")]
[JsonDerivedType(typeof(ErrorRateFault), "errorRate")]
[JsonDerivedType(typeof(PartitionFault), "partition")]
[JsonDerivedType(typeof(BrokerDelayFault), "brokerDelay")]
[JsonDerivedType(typeof(DatabaseSlowdownFault), "dbSlowdown")]
public abstract record Fault
{
    /// <summary>Fault id, unique within its scenario.</summary>
    [JsonPropertyOrder(-1)]
    public required string Id { get; init; }
}
