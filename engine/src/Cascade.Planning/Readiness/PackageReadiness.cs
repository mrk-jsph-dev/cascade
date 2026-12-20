namespace Cascade.Planning.Readiness;

/// <summary>Whether a plan package can be exported for a design, and what it would carry.</summary>
public sealed record PackageReadiness
{
    /// <summary>Design readiness the package reports.</summary>
    public required ReadinessAssessment Design { get; init; }

    /// <summary>
    /// False only for a blocking contradiction: the package would describe an inconsistent model.
    /// Drafts and open decisions still export, labeled as such.
    /// </summary>
    public required bool Exportable { get; init; }

    /// <summary>Why the package cannot be exported, when it cannot.</summary>
    public string? BlockedReason { get; init; }

    /// <summary>Optional reference artifacts with their own readiness, independent of <see cref="Exportable"/>.</summary>
    public required IReadOnlyList<ReferenceArtifact> Artifacts { get; init; }
}
