using Cascade.Catalog.Resolution;

namespace Cascade.Generation.Pipeline;

/// <summary>The effective options a generated project was rendered with.</summary>
public sealed record ManifestProfile
{
    /// <summary>Node id.</summary>
    public required string NodeId { get; init; }

    /// <summary>Project name.</summary>
    public required string Project { get; init; }

    /// <summary>Effective options with provenance.</summary>
    public required IReadOnlyList<ResolvedOption> Options { get; init; }

    /// <summary>Tested profiles covering the options.</summary>
    public required IReadOnlyList<string> VerifiedBy { get; init; }
}
