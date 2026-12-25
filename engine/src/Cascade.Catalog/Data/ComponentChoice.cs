namespace Cascade.Catalog.Data;

/// <summary>One option of a <see cref="ComponentChoiceGroup"/>, with the official page it was checked against.</summary>
public sealed record ComponentChoice
{
    /// <summary>Stable identifier, unique across all component choices; stored as the design's choice.</summary>
    public required string Id { get; init; }

    /// <summary>Display label, with the major version line where the project publishes one.</summary>
    public required string Label { get; init; }

    /// <summary>One or two factual sentences about what it is.</summary>
    public required string Description { get; init; }

    /// <summary>The official page (HTTPS) that supports the label and description.</summary>
    public required string Source { get; init; }

    /// <summary>Date (YYYY-MM-DD) of the check, when it is later than the group's.</summary>
    public string? VerifiedOn { get; init; }

    /// <summary>The deployment target the option runs on, when it exists on one cloud only.</summary>
    public string? Cloud { get; init; }

    /// <summary>Whether the option can be chosen.</summary>
    public required SupportStatus Status { get; init; }

    /// <summary>Why the option cannot be chosen, when <see cref="Status"/> does not allow it.</summary>
    public string? Reason { get; init; }
}
