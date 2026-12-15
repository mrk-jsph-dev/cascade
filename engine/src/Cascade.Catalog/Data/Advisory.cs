namespace Cascade.Catalog.Data;

/// <summary>A known security advisory affecting a package version, as of the catalog's snapshot date.</summary>
public sealed record Advisory
{
    /// <summary>GitHub advisory id, for example GHSA-x9vc-6hfv-hg8c.</summary>
    public required string Id { get; init; }

    /// <summary>Other identifiers, such as CVE ids.</summary>
    public required IReadOnlyList<string> Aliases { get; init; }

    /// <summary>Published severity.</summary>
    public required AdvisorySeverity Severity { get; init; }

    /// <summary>One-line description, including the fixed version.</summary>
    public required string Summary { get; init; }
}
