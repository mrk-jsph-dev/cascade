namespace Cascade.Catalog.Data;

/// <summary>One selectable implementation of a category.</summary>
public sealed record CatalogOption
{
    /// <summary>Option key, unique across categories.</summary>
    public required string Id { get; init; }

    /// <summary>Category the option belongs to.</summary>
    public required string Category { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>What the option generates.</summary>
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
}
