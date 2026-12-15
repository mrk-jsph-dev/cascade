namespace Cascade.Generation.Compatibility;

/// <summary>Result of checking a document's implementation settings against the catalog.</summary>
public sealed record CompatibilityReport
{
    /// <summary>Whether any issue blocks generation.</summary>
    public bool Blocked => Issues.Any(i => i.Severity == Validation.IssueSeverity.Error);

    /// <summary>Issues ordered by severity, then code, component and package.</summary>
    public required IReadOnlyList<CompatibilityIssue> Issues { get; init; }

    /// <summary>The package graph, ordered by project, then package.</summary>
    public required IReadOnlyList<PackageUse> Packages { get; init; }

    /// <summary>Tested profiles covering each component.</summary>
    public required IReadOnlyList<ProfileMatch> Profiles { get; init; }
}
