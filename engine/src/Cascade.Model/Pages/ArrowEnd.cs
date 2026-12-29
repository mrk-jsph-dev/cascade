namespace Cascade.Model;

/// <summary>
/// The target one end of an arrow is attached to. Visual only: an attached arrow is never a
/// connection between components. The arrow's <see cref="Annotation.Points"/> always hold its
/// geometry; the editor keeps the attached point on the target's outline as the target moves.
/// </summary>
public sealed record ArrowEnd
{
    /// <summary>What <see cref="Id"/> names.</summary>
    public required ArrowTargetKind Kind { get; init; }

    /// <summary>Id of the target.</summary>
    public required string Id { get; init; }
}
