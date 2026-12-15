namespace Cascade.Validation;

/// <summary>Practice rules passed out of the rules that apply to the document.</summary>
public sealed record PracticeScore
{
    /// <summary>Applicable rules with no violations.</summary>
    public required int Passed { get; init; }

    /// <summary>Rules with at least one entity to check.</summary>
    public required int Applicable { get; init; }

    /// <summary>Every practice rule in catalog order.</summary>
    public required IReadOnlyList<PracticeRuleResult> Rules { get; init; }
}
