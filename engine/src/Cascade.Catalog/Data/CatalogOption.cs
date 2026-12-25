namespace Cascade.Catalog.Data;

/// <summary>One selectable implementation of a category.</summary>
public sealed record CatalogOption
{
    /// <summary>Option key, unique across categories.</summary>
    public required string Id { get; init; }

    /// <summary>Category the option belongs to.</summary>
    public required string Category { get; init; }

    /// <summary>The <see cref="LanguageEntry"/> the option is for.</summary>
    public required string Language { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>What the option is.</summary>
    public required string Description { get; init; }

    /// <summary>Whether the option can be selected.</summary>
    public required SupportStatus Status { get; init; }

    /// <summary>Why the option cannot be selected, when it cannot.</summary>
    public string? Reason { get; init; }

    /// <summary>Packages the option can bring in; the exact set depends on the component.</summary>
    public required IReadOnlyList<string> Packages { get; init; }

    /// <summary>Options that must also be selected on the same component.</summary>
    public required IReadOnlyList<string> Requires { get; init; }

    /// <summary>Options that cannot be selected on the same component.</summary>
    public required IReadOnlyList<string> Conflicts { get; init; }

    /// <summary>Database families the option supports; null when it does not depend on one.</summary>
    public IReadOnlyList<string>? Databases { get; init; }

    /// <summary>What the project says about the families <see cref="Databases"/> leaves out.</summary>
    public string? DatabasesNote { get; init; }

    /// <summary>Hosting mappings of the brokers a messaging client works with; null when it is not tied to one.</summary>
    public IReadOnlyList<string>? Brokers { get; init; }

    /// <summary>The official page (HTTPS) that supports the label and description.</summary>
    public string? Source { get; init; }

    /// <summary>Date (YYYY-MM-DD) the option was last checked against <see cref="Source"/>.</summary>
    public string? VerifiedOn { get; init; }
}
