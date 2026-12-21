using System.Text.Json;

namespace Cascade.Validation;

/// <summary>Descriptors of every code the validator can report.</summary>
/// <param name="Validation">Validation rules (CAS-E/W0xx, E/W1xx, E/W2xx, P0xx), in catalog order.</param>
public sealed record RuleSet(IReadOnlyList<RuleDescriptor> Validation)
{
    /// <summary>The rules compiled into this build.</summary>
    public static RuleSet Current { get; } = new(RuleCatalog.All);

    /// <summary>
    /// Indented camel-case JSON with a trailing newline: the form checked in for the web app's
    /// prerendered rule reference, so a rule change shows up as a reviewable diff.
    /// </summary>
    public string ToJson() => JsonSerializer.Serialize(this, RuleSetJsonContext.Default.RuleSet) + "\n";
}
