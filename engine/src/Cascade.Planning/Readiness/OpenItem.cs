namespace Cascade.Planning.Readiness;

/// <summary>A decision or connection that is not settled yet.</summary>
public sealed record OpenItem
{
    /// <summary>
    /// Stable key: <c>style</c>, or <c>edge:</c>, <c>app:</c>, <c>technology:</c>, <c>pattern:</c> or
    /// <c>quality:</c> followed by the model id.
    /// </summary>
    public required string Key { get; init; }

    /// <summary>Why the item is open.</summary>
    public required OpenItemState State { get; init; }

    /// <summary>The canvas element to focus, when the item belongs to one.</summary>
    public OpenItemTarget? Target { get; init; }
}
