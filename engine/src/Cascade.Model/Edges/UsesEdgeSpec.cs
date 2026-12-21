namespace Cascade.Model;

/// <summary>Settings of a uses relationship.</summary>
public sealed record UsesEdgeSpec
{
    /// <summary>What the relationship is for, in the designer's words.</summary>
    public string? Description { get; init; }
}
