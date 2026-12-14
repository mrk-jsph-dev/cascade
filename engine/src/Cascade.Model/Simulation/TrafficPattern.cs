using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Arrival pattern of requests. Rates are requests per second.</summary>
[JsonPolymorphic(TypeDiscriminatorPropertyName = "type", UnknownDerivedTypeHandling = JsonUnknownDerivedTypeHandling.FailSerialization)]
[JsonDerivedType(typeof(ConstantTraffic), "constant")]
[JsonDerivedType(typeof(RampTraffic), "ramp")]
[JsonDerivedType(typeof(StepTraffic), "step")]
[JsonDerivedType(typeof(BurstTraffic), "burst")]
[JsonDerivedType(typeof(PoissonTraffic), "poisson")]
public abstract record TrafficPattern;
