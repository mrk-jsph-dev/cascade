namespace Cascade.Model;

/// <summary>
/// One canvas. Every page shares the document's single semantic model and places a chosen subset of
/// its components, cloud services and pipeline stages (those in its layout), with annotations.
/// </summary>
public sealed record Page
{
    /// <summary>Page id.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Name { get; init; }

    /// <summary>Placement of the components, services, stages and groups shown on this page.</summary>
    public required Layout Layout { get; init; }

    /// <summary>Visual-only shapes, text, notes and arrows on this page.</summary>
    public required IReadOnlyList<Annotation> Annotations { get; init; }
}
