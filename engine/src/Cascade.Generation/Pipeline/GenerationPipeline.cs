using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Cascade.Catalog;
using Cascade.Catalog.Resolution;
using Cascade.Generation.Adapters;
using Cascade.Generation.Compatibility;
using Cascade.Generation.Compose;
using Cascade.Generation.Dotnet;
using Cascade.Generation.Ir;
using Cascade.Generation.Packaging;
using Cascade.Generation.Planning;
using Cascade.Model.Serialization;
using Cascade.Validation;

namespace Cascade.Generation.Pipeline;

/// <summary>
/// Turns a document into a generated solution, deterministically: the same document, catalog and
/// generator version always yield byte-identical files, in the browser and in the CLI.
/// </summary>
/// <remarks>
/// Validate → resolve profiles → plan packages → check compatibility → build IR → render (code
/// adapter, then deployment adapter) → normalize → manifest. Errors in model or generation
/// validation, or compatibility errors, stop before rendering.
/// </remarks>
public static class GenerationPipeline
{
    /// <summary>Name of the manifest file at the archive root.</summary>
    public const string ManifestFileName = "cascade.manifest.json";

    /// <summary>Name of the architecture document copy at the archive root.</summary>
    public const string ArchitectureFileName = "cascade.architecture.json";

    /// <summary>Generates a solution.</summary>
    /// <param name="document">Source document.</param>
    /// <param name="generatorVersion">Engine version written into banners and the manifest.</param>
    /// <param name="catalog">Catalog to use; the embedded catalog when null.</param>
    public static GenerationResult Generate(CascadeDocument document, string generatorVersion, CatalogSet? catalog = null)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentException.ThrowIfNullOrWhiteSpace(generatorVersion);
        catalog ??= CatalogSet.Embedded;

        ValidationReport validation = ArchitectureValidator.Validate(document);
        IReadOnlyList<NodeProfile> profiles = ProfileResolver.Resolve(document, catalog.Dependencies);
        IReadOnlyList<PlannedProject> plan = DotnetPackagePlanner.Plan(document, profiles);
        CompatibilityReport compatibility = CompatibilityAnalyzer.Analyze(document, catalog, profiles, plan);
        bool blocked = compatibility.Blocked || validation.Issues.Any(i =>
            i.Severity == IssueSeverity.Error && i.Scope is RuleScope.Model or RuleScope.Generation);
        if (blocked)
        {
            return new GenerationResult
            {
                Blocked = true,
                Validation = validation,
                Compatibility = compatibility,
                Profiles = profiles,
                Files = [],
            };
        }

        var notes = new List<GenerationNote>();
        // Profiles that cover every component at once: the ones the whole solution was verified as.
        List<string> covering = [.. catalog.Dependencies.Profiles
            .Select(p => p.Id)
            .Where(id => compatibility.Profiles.All(m => m.ProfileIds.Contains(id, StringComparer.Ordinal)))];
        SolutionIr solution = IrBuilder.Build(document, catalog, profiles, plan, CompatibilityAnalyzer.CentralVersions(compatibility), covering, generatorVersion, notes);
        var context = new RenderContext(solution, new ScriptModel(solution, notes));
        new DotnetAdapter().Emit(context);
        new ComposeDeploymentAdapter().Emit(context);
        context.Add(ArchitectureFileName, CascadeDocumentSerializer.Serialize(document), [.. document.Nodes.Select(n => n.Id)]);

        var files = new List<(EmittedFile Source, string Content)>();
        foreach (EmittedFile file in context.Files.OrderBy(f => f.Path, StringComparer.Ordinal))
        {
            string content = file.Path == ArchitectureFileName ? file.Content : FileNormalizer.Normalize(file.Path, file.Content, generatorVersion);
            files.Add((file, content));
        }

        var manifest = new GenerationManifest
        {
            GeneratorVersion = generatorVersion,
            CatalogVersion = solution.CatalogVersion,
            AdvisorySnapshotDate = solution.AdvisorySnapshotDate,
            TargetFramework = solution.Framework.Id,
            DocumentId = document.Id,
            DocumentName = document.Name,
            Root = solution.Slug,
            Profiles = [.. solution.Projects.Select(p => new ManifestProfile
            {
                NodeId = p.NodeId,
                Project = p.Name,
                Options = profiles.First(n => n.NodeId == p.NodeId).Options,
                VerifiedBy = compatibility.Profiles.FirstOrDefault(m => m.NodeId == p.NodeId)?.ProfileIds ?? [],
            })],
            Packages = [.. solution.Packages.Select(p => new ManifestPackage(p.Id, p.Version))],
            Files = [.. files.Select(f => new ManifestFile
            {
                Path = f.Source.Path,
                TemplateId = f.Source.TemplateId,
                NodeIds = f.Source.NodeIds,
                Bytes = Encoding.UTF8.GetByteCount(f.Content),
                Sha256 = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(f.Content))),
            })],
            Notes = notes,
        };
        string manifestJson = JsonSerializer.Serialize(manifest, GenerationJsonContext.Default.GenerationManifest) + "\n";

        List<GeneratedFile> output = [.. files.Select(f => new GeneratedFile($"{solution.Slug}/{f.Source.Path}", f.Content))];
        output.Add(new GeneratedFile($"{solution.Slug}/{ManifestFileName}", manifestJson));
        return new GenerationResult
        {
            Blocked = false,
            Validation = validation,
            Compatibility = compatibility,
            Profiles = profiles,
            Files = [.. output.OrderBy(f => f.Path, StringComparer.Ordinal)],
            Manifest = manifest,
        };
    }

    /// <summary>Packages a result's files into the deterministic ZIP archive.</summary>
    /// <exception cref="InvalidOperationException">The result is blocked.</exception>
    public static byte[] CreateArchive(GenerationResult result)
    {
        ArgumentNullException.ThrowIfNull(result);
        return result.Blocked
            ? throw new InvalidOperationException("Generation is blocked; there is nothing to archive.")
            : DeterministicZip.Create(result.Files);
    }

    /// <summary>Builds the preview the web app shows: reports, manifest and file contents relative to the archive root.</summary>
    public static GenerationPreview Preview(GenerationResult result)
    {
        ArgumentNullException.ThrowIfNull(result);
        int prefix = result.Manifest is null ? 0 : result.Manifest.Root.Length + 1;
        return new GenerationPreview
        {
            Blocked = result.Blocked,
            Validation = result.Validation,
            Compatibility = result.Compatibility,
            Profiles = result.Profiles,
            Manifest = result.Manifest,
            Files = [.. result.Files.Select(f => new PreviewFile(f.Path[prefix..], f.Content))],
        };
    }
}
