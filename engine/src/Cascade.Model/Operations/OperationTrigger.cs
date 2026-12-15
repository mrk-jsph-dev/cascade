using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>What starts an operation.</summary>
[JsonPolymorphic(TypeDiscriminatorPropertyName = "type", UnknownDerivedTypeHandling = JsonUnknownDerivedTypeHandling.FailSerialization)]
[JsonDerivedType(typeof(HttpTrigger), "http")]
[JsonDerivedType(typeof(MessageTrigger), "message")]
public abstract record OperationTrigger;
