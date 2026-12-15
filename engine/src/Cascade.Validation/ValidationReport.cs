namespace Cascade.Validation;

/// <summary>Everything the validator found in one document.</summary>
public sealed record ValidationReport
{
    /// <summary>Issues in rule-catalog order, then document order; at most <see cref="ArchitectureValidator.MaxIssues"/>.</summary>
    public required IReadOnlyList<ValidationIssue> Issues { get; init; }

    /// <summary>True when more issues were found than are listed.</summary>
    public required bool Truncated { get; init; }

    /// <summary>Issue totals, including issues dropped by truncation.</summary>
    public required IssueCounts Counts { get; init; }

    /// <summary>Practice score.</summary>
    public required PracticeScore Practice { get; init; }
}
