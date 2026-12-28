using Cascade.Planning.Readiness;

namespace Cascade.Planning.Package;

/// <summary>What the export dialog shows before the archive is built.</summary>
public sealed record PlanPreview
{
    /// <summary>Archive file name.</summary>
    public required string FileName { get; init; }

    /// <summary>The design the plan is about, or null when it covers the whole project.</summary>
    public DesignArea? Design { get; init; }

    /// <summary>Package readiness.</summary>
    public required PackageReadiness Readiness { get; init; }

    /// <summary>Paths of the files the archive will contain, relative to its root, in reading order.</summary>
    public required IReadOnlyList<string> Files { get; init; }

    /// <summary>What changed since the earlier design, for a change plan; null for a full plan.</summary>
    public PlanChanges? Changes { get; init; }
}
