namespace Cascade.Validation;

/// <summary>Runs every rule in the <see cref="RuleCatalog"/> over a document.</summary>
public static class ArchitectureValidator
{
    /// <summary>
    /// Most issues listed in one report. A badly broken document can produce thousands; the UI
    /// needs only enough to start fixing, and the counts still include the rest.
    /// </summary>
    public const int MaxIssues = 500;

    /// <summary>Validates a document. Deterministic: equal documents give equal reports.</summary>
    public static ValidationReport Validate(CascadeDocument document)
    {
        ArgumentNullException.ThrowIfNull(document);
        var context = new ValidationContext(document);
        var issues = new List<ValidationIssue>();
        var practice = new List<PracticeRuleResult>();
        foreach (ValidationRule rule in RuleCatalog.Rules)
        {
            var report = new RuleReport(rule.Descriptor, document, issues);
            rule.Evaluate(context, report);
            if (rule.Descriptor.Scope == RuleScope.Practice)
            {
                practice.Add(new PracticeRuleResult
                {
                    Code = rule.Descriptor.Code,
                    Title = rule.Descriptor.Title,
                    Status = !report.IsApplicable ? PracticeRuleStatus.NotApplicable
                        : report.IssueCount == 0 ? PracticeRuleStatus.Passed
                        : PracticeRuleStatus.Failed,
                });
            }
        }

        return new ValidationReport
        {
            Issues = issues.Count > MaxIssues ? issues[..MaxIssues] : issues,
            Truncated = issues.Count > MaxIssues,
            Counts = new IssueCounts
            {
                Errors = issues.Count(i => i.Severity == IssueSeverity.Error),
                Warnings = issues.Count(i => i.Severity == IssueSeverity.Warning),
                Infos = issues.Count(i => i.Severity == IssueSeverity.Info),
            },
            Practice = new PracticeScore
            {
                Passed = practice.Count(r => r.Status == PracticeRuleStatus.Passed),
                Applicable = practice.Count(r => r.Status != PracticeRuleStatus.NotApplicable),
                Rules = practice,
            },
        };
    }
}
