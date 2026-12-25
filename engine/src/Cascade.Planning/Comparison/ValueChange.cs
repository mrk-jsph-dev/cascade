namespace Cascade.Planning.Comparison;

/// <summary>One difference inside a changed item. The texts are plain text and may contain designer text.</summary>
public sealed record ValueChange
{
    /// <summary>What differs, for example "Replicas" or "Operation PlaceOrder".</summary>
    public required string Label { get; init; }

    /// <summary>Whether the value was added, removed or changed.</summary>
    public required ChangeKind Change { get; init; }

    /// <summary>The older value; null when it was added, or when there is nothing to show.</summary>
    public string? Before { get; init; }

    /// <summary>The newer value; null when it was removed, or when there is nothing to show.</summary>
    public string? After { get; init; }

    /// <summary>
    /// Whether it is a modeling setting, such as a replica count or a timeout, which a plan does not
    /// treat as a decision. Internal, so it is not serialized.
    /// </summary>
    internal bool Modeling { get; init; }
}
