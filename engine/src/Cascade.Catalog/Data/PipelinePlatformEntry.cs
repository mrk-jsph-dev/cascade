namespace Cascade.Catalog.Data;

/// <summary>A CI/CD platform a design can name.</summary>
public sealed record PipelinePlatformEntry
{
    /// <summary>Stable id. One the document format knows is stored by id; any other is stored by its label.</summary>
    public required string Id { get; init; }

    /// <summary>Name shown to users.</summary>
    public required string Label { get; init; }

    /// <summary>Official page the name was checked against.</summary>
    public required string Source { get; init; }

    /// <summary>Date the source was read, ISO 8601.</summary>
    public required string VerifiedOn { get; init; }
}
