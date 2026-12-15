using Cascade.Catalog.Resolution;
using Cascade.Generation.Compatibility;
using Cascade.Validation;

namespace Cascade.Generation.Pipeline;

/// <summary>
/// What the browser's Generate views show: reports, profiles, the manifest and file contents.
/// The ZIP archive is produced separately from the same deterministic files.
/// </summary>
public sealed record GenerationPreview
{
    /// <summary>Whether generation is blocked.</summary>
    public required bool Blocked { get; init; }

    /// <summary>Validation report.</summary>
    public required ValidationReport Validation { get; init; }

    /// <summary>Compatibility report.</summary>
    public required CompatibilityReport Compatibility { get; init; }

    /// <summary>Effective profiles.</summary>
    public required IReadOnlyList<NodeProfile> Profiles { get; init; }

    /// <summary>Manifest; null when blocked.</summary>
    public GenerationManifest? Manifest { get; init; }

    /// <summary>File contents by path, in manifest order; empty when blocked.</summary>
    public required IReadOnlyList<PreviewFile> Files { get; init; }
}
