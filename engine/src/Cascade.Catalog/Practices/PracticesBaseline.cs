namespace Cascade.Catalog.Practices;

/// <summary>
/// The versioned Modern Practices Baseline: what generated projects must use and must avoid.
/// </summary>
public sealed record PracticesBaseline
{
    /// <summary>Editor hint naming the JSON Schema of the file; ignored by the engine.</summary>
    [System.Text.Json.Serialization.JsonPropertyName("$schema")]
    public string? Schema { get; init; }

    /// <summary>Catalog version; matches the dependency catalog.</summary>
    public required string CatalogVersion { get; init; }

    /// <summary>Baseline version, year and quarter of the review.</summary>
    public required string BaselineVersion { get; init; }

    /// <summary>Date of the last review, ISO 8601.</summary>
    public required string ReviewedOn { get; init; }

    /// <summary>Entries.</summary>
    public required IReadOnlyList<Practice> Practices { get; init; }
}
