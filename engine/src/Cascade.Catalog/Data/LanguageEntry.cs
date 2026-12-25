namespace Cascade.Catalog.Data;

/// <summary>A language platform that services, workers and gateways can be written for, supported or planned.</summary>
public sealed record LanguageEntry
{
    /// <summary>Language key; runtimes, options and hosting mappings refer to it.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>Whether the language can be selected.</summary>
    public required SupportStatus Status { get; init; }

    /// <summary>Why the language cannot be selected, when it cannot.</summary>
    public string? Reason { get; init; }
}
