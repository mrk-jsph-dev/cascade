namespace Cascade.Validation;

/// <summary>Result of one practice rule.</summary>
public sealed record PracticeRuleResult
{
    /// <summary>Rule code.</summary>
    public required string Code { get; init; }

    /// <summary>Short rule name.</summary>
    public required string Title { get; init; }

    /// <summary>Outcome for this document.</summary>
    public required PracticeRuleStatus Status { get; init; }
}
