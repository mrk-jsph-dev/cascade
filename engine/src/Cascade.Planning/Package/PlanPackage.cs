using Cascade.Planning.Readiness;

namespace Cascade.Planning.Package;

/// <summary>The plan package for a document, or for one of its designs.</summary>
public sealed record PlanPackage
{
    /// <summary>Root directory inside the archive; the archive is named after it.</summary>
    public required string Root { get; init; }

    /// <summary>Archive file name: <see cref="Root"/> plus <c>.zip</c>.</summary>
    public required string FileName { get; init; }

    /// <summary>The design the plan is about, or null when it covers the whole project.</summary>
    public DesignArea? Design { get; init; }

    /// <summary>Package readiness. When not exportable, <see cref="Files"/> is empty.</summary>
    public required PackageReadiness Readiness { get; init; }

    /// <summary>Files in reading order. Only files with content for this design are included.</summary>
    public required IReadOnlyList<PlanFile> Files { get; init; }

    /// <summary>What changed since the earlier design, for a change plan; null for a full plan.</summary>
    public PlanChanges? Changes { get; init; }
}
