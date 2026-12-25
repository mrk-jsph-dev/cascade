namespace Cascade.Planning.Comparison;

/// <summary>A component, connection, decision or other part of the design that differs.</summary>
public sealed record ComparisonItem
{
    /// <summary>Whether the item was added, removed or changed.</summary>
    public required ChangeKind Change { get; init; }

    /// <summary>What the item is, for example "Service" or "Decision".</summary>
    public required string Type { get; init; }

    /// <summary>The designer's name for it in the newer version, or in the older one when it was removed.</summary>
    public required string Name { get; init; }

    /// <summary>What differs inside a changed item; empty for an added or removed one.</summary>
    public required IReadOnlyList<ValueChange> Values { get; init; }

    /// <summary>
    /// The plan's reference for it, such as C1: in the newer version, or in the older one when it was
    /// removed. Null for parts a plan does not number. Internal, so it is not serialized.
    /// </summary>
    internal string? Reference { get; init; }
}
