using System.Text.Json.Serialization;

namespace Cascade.Validation;

/// <summary>Outcome of one practice rule for a document.</summary>
public enum PracticeRuleStatus
{
    /// <summary>The document has entities the rule applies to and none violates it.</summary>
    [JsonStringEnumMemberName("passed")]
    Passed,

    /// <summary>At least one entity violates the rule.</summary>
    [JsonStringEnumMemberName("failed")]
    Failed,

    /// <summary>Nothing in the document is subject to the rule.</summary>
    [JsonStringEnumMemberName("notApplicable")]
    NotApplicable,
}
