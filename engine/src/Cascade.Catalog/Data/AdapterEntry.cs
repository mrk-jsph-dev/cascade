namespace Cascade.Catalog.Data;

/// <summary>A code-generation ecosystem, supported or planned.</summary>
public sealed record AdapterEntry
{
    /// <summary>Adapter key, matching the document's ecosystem value.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>Whether the adapter can be selected.</summary>
    public required SupportStatus Status { get; init; }

    /// <summary>Why the adapter cannot be selected, when it cannot.</summary>
    public string? Reason { get; init; }
}
