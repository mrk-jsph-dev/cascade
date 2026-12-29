using System.Text.Json.Serialization;

namespace Cascade.Validation;

/// <summary>The part of the workflow a rule protects.</summary>
public enum RuleScope
{
    /// <summary>Structural soundness of the architecture itself.</summary>
    [JsonStringEnumMemberName("model")]
    Model,

    /// <summary>Distributed-systems practices whose absence makes the designed system unreliable.</summary>
    [JsonStringEnumMemberName("practice")]
    Practice,
}
