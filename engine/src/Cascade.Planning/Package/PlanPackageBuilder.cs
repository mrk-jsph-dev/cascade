using Cascade.Packaging;
using Cascade.Planning.Labels;
using Cascade.Planning.Readiness;

namespace Cascade.Planning.Package;

/// <summary>
/// Builds the technical and non-functional plan package from the canonical model. The same
/// document produces the same files and archive bytes in the browser engine and the CLI.
/// </summary>
public static class PlanPackageBuilder
{
    /// <summary>Suffix of the package root directory and archive name of a plan for the whole project.</summary>
    public const string NameSuffix = "-technical-and-non-functional-plan";

    /// <summary>Suffix of the root directory and archive name of a change plan, after the design it is about, if it is about one.</summary>
    public const string ChangeNameSuffix = "-change-plan";

    /// <summary>Builds the package without reference artifacts, validating <paramref name="document"/> first.</summary>
    public static PlanPackage Build(CascadeDocument document) => Build(document, PlanOptions.Default);

    /// <summary>Builds the package with <paramref name="options"/>, validating <paramref name="document"/> first.</summary>
    public static PlanPackage Build(CascadeDocument document, PlanOptions options) =>
        Build(document, ArchitectureValidator.Validate(document), options);

    /// <summary>Builds the package from <paramref name="document"/> and the validator's <paramref name="report"/> for it.</summary>
    public static PlanPackage Build(CascadeDocument document, ValidationReport report) => Build(document, report, PlanOptions.Default);

    /// <summary>Builds the package from <paramref name="document"/>, the validator's <paramref name="report"/> for it and <paramref name="options"/>.</summary>
    public static PlanPackage Build(CascadeDocument document, ValidationReport report, PlanOptions options) => Create(document, report, options, earlier: null);

    /// <summary>
    /// Builds a change plan: the whole plan for <paramref name="document"/>, with a list of what changed
    /// since <paramref name="earlier"/> and a prompt to plan only that. It is not exportable when nothing
    /// changed that a plan covers.
    /// </summary>
    public static PlanPackage BuildChange(CascadeDocument earlier, CascadeDocument document, PlanOptions options)
    {
        ArgumentNullException.ThrowIfNull(earlier);
        return Create(document, ArchitectureValidator.Validate(document), options, earlier);
    }

    private static PlanPackage Create(CascadeDocument document, ValidationReport report, PlanOptions options, CascadeDocument? earlier)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(report);
        ArgumentNullException.ThrowIfNull(options);

        DesignArea? area = PlanScope.Resolve(document, options.Design);
        PackageReadiness readiness = PlanReadiness.Package(document, report, options);
        CascadeDocument planned = PlanScope.Narrow(document, area);
        PlanChanges? changes = null;
        if (earlier is not null)
        {
            if (readiness.Exportable && area is { } one && !DesignAreas.Of(earlier).Contains(one))
            {
                string name = PlanLabels.Area(one).ToLowerInvariant();
                readiness = readiness with { Exportable = false, BlockedReason = $"The earlier design has no {name} design, so there is nothing to compare this {name} plan with." };
            }

            earlier = PlanScope.Narrow(earlier, area);
            changes = PlanChanges.Between(earlier, planned, area);
        }

        if (readiness.Exportable && changes is { HasWork: false })
        {
            readiness = readiness with
            {
                Exportable = false,
                BlockedReason = changes.HasDifferences
                    ? "There is nothing to plan. Since the earlier design, only the drawing or settings the plan does not use changed."
                    : "There is nothing to plan. The design has not changed since the earlier one.",
            };
        }

        string root = Names.SlugFromText(document.Name, "project") + Suffix(document, area, changes is not null);
        IReadOnlyList<PlanFile> files = [];
        if (readiness.Exportable)
        {
            IReadOnlyList<PlanFile> references = new References.ReferenceArtifacts(document).Files(options);
            files = new PlanDocuments(planned, readiness, references, changes is null ? null : (changes, earlier!), area, document).Write();
        }

        return new PlanPackage
        {
            Root = root,
            FileName = root + ".zip",
            Design = area,
            Readiness = readiness,
            Files = files,
            Changes = changes,
        };
    }

    // Plans of one project's designs go into folders of their own, so one never overwrites another.
    private static string Suffix(CascadeDocument document, DesignArea? area, bool change)
    {
        IReadOnlyList<DesignArea> areas = area is { } one ? [one] : DesignAreas.Of(document);
        return area is null && areas.Contains(DesignArea.Architecture)
            ? change ? ChangeNameSuffix : NameSuffix
            : $"-{string.Join("-and-", areas.Select(a => PlanLabels.Area(a).ToLowerInvariant()))}{(change ? ChangeNameSuffix : "-plan")}";
    }

    /// <summary>The archive name, readiness and file list, for showing before export.</summary>
    public static PlanPreview Preview(PlanPackage package)
    {
        ArgumentNullException.ThrowIfNull(package);
        return new PlanPreview { FileName = package.FileName, Design = package.Design, Readiness = package.Readiness, Files = [.. package.Files.Select(f => f.Path)], Changes = package.Changes };
    }

    /// <summary>The deterministic ZIP archive: every file under <see cref="PlanPackage.Root"/>.</summary>
    /// <exception cref="InvalidOperationException">The package is not exportable.</exception>
    public static byte[] CreateArchive(PlanPackage package)
    {
        ArgumentNullException.ThrowIfNull(package);
        if (!package.Readiness.Exportable)
        {
            throw new InvalidOperationException(package.Readiness.BlockedReason);
        }

        return DeterministicZip.Create(package.Files.Select(f => new ArchiveEntry($"{package.Root}/{f.Path}", f.Content)));
    }
}
