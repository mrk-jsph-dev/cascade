namespace Cascade.Validation;

/// <summary>Catalog entry describing a rule, used for documentation and the rule list.</summary>
public sealed record RuleDescriptor
{
    /// <summary>Stable code.</summary>
    public required string Code { get; init; }

    /// <summary>Short name.</summary>
    public required string Title { get; init; }

    /// <summary>Scope.</summary>
    public required RuleScope Scope { get; init; }

    /// <summary>Severity of every issue the rule produces.</summary>
    public required IssueSeverity Severity { get; init; }

    /// <summary>Why the rule exists and what goes wrong without it.</summary>
    public required string Rationale { get; init; }

    /// <summary>The design the rule checks, or null for a rule that checks all of them.</summary>
    public DesignArea? Area { get; init; }

    /// <summary>Official pages the rule's claims come from, when it makes any about the outside world.</summary>
    public IReadOnlyList<string>? Sources { get; init; }

    /// <summary>Date the text of <see cref="Sources"/> was last read, as yyyy-MM-dd.</summary>
    public string? VerifiedOn { get; init; }
}
