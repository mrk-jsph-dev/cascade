using System.Text.Json;
using Cascade.Generation.Pipeline;
using Cascade.Validation;

namespace Cascade.Generation.Compatibility;

/// <summary>Descriptors of every code the validator and the compatibility analyzer can report.</summary>
/// <param name="Validation">Validation rules (CAS-E/W0xx, E/W1xx, E/W2xx, P0xx), in catalog order.</param>
/// <param name="Compatibility">Compatibility checks (CAS-E/W/I3xx), errors first, then by code.</param>
public sealed record RuleSet(IReadOnlyList<RuleDescriptor> Validation, IReadOnlyList<RuleDescriptor> Compatibility)
{
    /// <summary>The rules compiled into this build.</summary>
    public static RuleSet Current { get; } = new(RuleCatalog.All, CompatibilityRuleCatalog.All);

    /// <summary>
    /// Indented camel-case JSON with a trailing newline: the form checked in for the web app's
    /// prerendered rule reference, so a rule change shows up as a reviewable diff.
    /// </summary>
    public string ToJson() => JsonSerializer.Serialize(this, GenerationJsonContext.Default.RuleSet) + "\n";
}
