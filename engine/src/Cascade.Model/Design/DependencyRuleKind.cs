using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Whether one module may depend on another.</summary>
public enum DependencyRuleKind
{
    /// <summary>The dependency is permitted.</summary>
    [JsonStringEnumMemberName("allowed")]
    Allowed,

    /// <summary>The dependency must not exist.</summary>
    [JsonStringEnumMemberName("forbidden")]
    Forbidden,
}
