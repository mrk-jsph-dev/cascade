namespace Cascade.Validation;

/// <summary>
/// A pure check over a document. Rules read the <see cref="ValidationContext"/> and report through
/// a <see cref="RuleReport"/>; they never modify the document. Every rule walks the document's
/// arrays in order, so its issues come out in document order on every runtime.
/// </summary>
internal abstract class ValidationRule(
    string code,
    string title,
    RuleScope scope,
    IssueSeverity severity,
    string rationale,
    DesignArea? area = DesignArea.Architecture,
    IReadOnlyList<string>? sources = null,
    string? verifiedOn = null)
{
    public RuleDescriptor Descriptor { get; } = new()
    {
        Code = code,
        Title = title,
        Scope = scope,
        Severity = severity,
        Rationale = rationale,
        Area = area,
        Sources = sources,
        VerifiedOn = verifiedOn,
    };

    public abstract void Evaluate(ValidationContext context, RuleReport report);
}
