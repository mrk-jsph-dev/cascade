namespace Cascade.Model;

/// <summary>
/// One view of the architecture. Every page shares the document's single semantic model: an
/// architecture page places a chosen subset of components (those in its layout), and a planning page
/// holds only annotations.
/// </summary>
public sealed record Page
{
    /// <summary>Page id.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Name { get; init; }

    /// <summary>Whether the page shows components or only annotations.</summary>
    public required PageKind Kind { get; init; }

    /// <summary>Placement of the components and groups shown on this page.</summary>
    public required Layout Layout { get; init; }

    /// <summary>Visual-only shapes, text, notes and arrows on this page.</summary>
    public required IReadOnlyList<Annotation> Annotations { get; init; }
}
