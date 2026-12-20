namespace Cascade.Planning.Readiness;

/// <summary>An optional reference artifact the package could include, with its readiness.</summary>
public sealed record ReferenceArtifact
{
    /// <summary>Stable id: <c>infrastructure</c> or <c>pipeline</c>.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>Readiness of the artifact for this design.</summary>
    public required ArtifactStatus Status { get; init; }

    /// <summary>Why the artifact is not emitted or what it needs, when that applies.</summary>
    public string? Reason { get; init; }
}
