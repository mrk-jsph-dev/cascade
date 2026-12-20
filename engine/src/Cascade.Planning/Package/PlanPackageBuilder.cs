using Cascade.Generation.Naming;
using Cascade.Generation.Packaging;
using Cascade.Planning.Readiness;

namespace Cascade.Planning.Package;

/// <summary>
/// Builds the technical and non-functional plan package from the canonical model. The same
/// document produces the same files and archive bytes in the browser engine and the CLI.
/// </summary>
public static class PlanPackageBuilder
{
    /// <summary>Suffix of the package root directory and archive name.</summary>
    public const string NameSuffix = "-technical-and-non-functional-plan";

    /// <summary>Builds the package, validating <paramref name="document"/> first.</summary>
    public static PlanPackage Build(CascadeDocument document) =>
        Build(document, ArchitectureValidator.Validate(document));

    /// <summary>Builds the package from <paramref name="document"/> and the validator's <paramref name="report"/> for it.</summary>
    public static PlanPackage Build(CascadeDocument document, ValidationReport report)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(report);

        PackageReadiness readiness = PlanReadiness.Package(document, report);
        string root = Names.SlugFromText(document.Name, "project") + NameSuffix;
        return new PlanPackage
        {
            Root = root,
            FileName = root + ".zip",
            Readiness = readiness,
            Files = readiness.Exportable ? new PlanDocuments(document, readiness).Write() : [],
        };
    }

    /// <summary>The archive name, readiness and file list, for showing before export.</summary>
    public static PlanPreview Preview(PlanPackage package)
    {
        ArgumentNullException.ThrowIfNull(package);
        return new PlanPreview { FileName = package.FileName, Readiness = package.Readiness, Files = [.. package.Files.Select(f => f.Path)] };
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

        return DeterministicZip.Create(package.Files.Select(f => new GeneratedFile($"{package.Root}/{f.Path}", f.Content)));
    }
}
