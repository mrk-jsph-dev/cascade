using System.Text.Json.Serialization;

namespace Cascade.Validation;

/// <summary>The part of the workflow a rule protects.</summary>
public enum RuleScope
{
    /// <summary>Structural soundness of the architecture itself.</summary>
    [JsonStringEnumMemberName("model")]
    Model,

    /// <summary>Inputs the simulation needs to produce meaningful results.</summary>
    [JsonStringEnumMemberName("simulation")]
    Simulation,

    /// <summary>Constraints of the code generator.</summary>
    [JsonStringEnumMemberName("generation")]
    Generation,

    /// <summary>Distributed-systems practices whose absence makes the generated system unreliable.</summary>
    [JsonStringEnumMemberName("practice")]
    Practice,
}
