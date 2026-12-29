using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Latency distribution of the former simulation, kept from older documents. Values are integer microseconds.</summary>
[JsonPolymorphic(TypeDiscriminatorPropertyName = "type", UnknownDerivedTypeHandling = JsonUnknownDerivedTypeHandling.FailSerialization)]
[JsonDerivedType(typeof(FixedDistribution), "fixed")]
[JsonDerivedType(typeof(UniformDistribution), "uniform")]
[JsonDerivedType(typeof(LogNormalDistribution), "lognormal")]
public abstract record Distribution;
