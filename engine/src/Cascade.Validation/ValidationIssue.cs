namespace Cascade.Validation;

/// <summary>One problem found in a document.</summary>
public sealed record ValidationIssue
{
    /// <summary>Stable rule code, e.g. CAS-E003 or CAS-P001.</summary>
    public required string Code { get; init; }

    /// <summary>Severity of the rule that produced the issue.</summary>
    public required IssueSeverity Severity { get; init; }

    /// <summary>Scope of the rule that produced the issue.</summary>
    public required RuleScope Scope { get; init; }

    /// <summary>The design the issue belongs to.</summary>
    public required DesignArea Area { get; init; }

    /// <summary>Location in the document.</summary>
    public required IssueTarget Target { get; init; }

    /// <summary>Human-readable explanation naming the affected entities.</summary>
    public required string Message { get; init; }

    /// <summary>Automatic fix, when the rule has one.</summary>
    public IssueFix? Fix { get; init; }
}
