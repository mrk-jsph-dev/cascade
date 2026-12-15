using Cascade.Catalog.Resolution;
using Cascade.Generation.Compatibility;
using Cascade.Generation.Packaging;
using Cascade.Validation;

namespace Cascade.Generation.Pipeline;

/// <summary>Outcome of <see cref="GenerationPipeline.Generate"/>.</summary>
public sealed record GenerationResult
{
    /// <summary>Whether validation or compatibility errors prevented generation; <see cref="Files"/> is then empty.</summary>
    public required bool Blocked { get; init; }

    /// <summary>Architecture validation report.</summary>
    public required ValidationReport Validation { get; init; }

    /// <summary>Compatibility report.</summary>
    public required CompatibilityReport Compatibility { get; init; }

    /// <summary>Effective profiles of the generated components.</summary>
    public required IReadOnlyList<NodeProfile> Profiles { get; init; }

    /// <summary>Files under <see cref="Manifest"/>.Root, ordered by path; includes the manifest and architecture files.</summary>
    public required IReadOnlyList<GeneratedFile> Files { get; init; }

    /// <summary>Manifest; null when blocked.</summary>
    public GenerationManifest? Manifest { get; init; }
}
