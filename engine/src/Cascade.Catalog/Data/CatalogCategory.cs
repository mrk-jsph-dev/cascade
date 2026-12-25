namespace Cascade.Catalog.Data;

/// <summary>A choice every applicable component makes, such as its API style or data access.</summary>
public sealed record CatalogCategory
{
    /// <summary>Category key, for example <c>persistence</c>.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>What the choice controls.</summary>
    public required string Description { get; init; }

    /// <summary>Node kinds the category applies to, as document kind names.</summary>
    public required IReadOnlyList<string> AppliesTo { get; init; }

    /// <summary>The option suggested for each supported language, by language key.</summary>
    public required IReadOnlyDictionary<string, string> Defaults { get; init; }
}
