namespace Cascade.Model;

/// <summary>A named visual group of components.</summary>
public sealed record Group
{
    /// <summary>Group id.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Name { get; init; }

    /// <summary>A page the group links to, if any.</summary>
    public string? LinkPageId { get; init; }

    /// <summary>How the group's frame and name are drawn, or null for the default. Visual only.</summary>
    public ShapeStyle? Style { get; init; }
}
