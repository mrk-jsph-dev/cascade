namespace Cascade.Catalog.Data;

/// <summary>A runtime release a component can be written for, such as .NET 10, Node.js 26, Python 3.15 or Java 25.</summary>
public sealed record RuntimeEntry
{
    /// <summary>Stable identifier, stored as the design's language and framework choice.</summary>
    public required string Id { get; init; }

    /// <summary>The <see cref="LanguageEntry"/> the runtime belongs to.</summary>
    public required string Language { get; init; }

    /// <summary>Display name: the language and the release.</summary>
    public required string Label { get; init; }

    /// <summary>Whether the runtime can be selected, and which one its language recommends.</summary>
    public required SupportStatus Status { get; init; }

    /// <summary>End of the publisher's support: YYYY-MM-DD, or YYYY-MM when the publisher names only the month.</summary>
    public required string SupportEnds { get; init; }

    /// <summary>The release's support phase, in words.</summary>
    public required string Note { get; init; }

    /// <summary>The official page (HTTPS) that states the support dates.</summary>
    public required string Source { get; init; }

    /// <summary>Date (YYYY-MM-DD) the entry was last checked against <see cref="Source"/>.</summary>
    public required string VerifiedOn { get; init; }

    /// <summary>The version a pipeline's setup step installs; every language except .NET has one.</summary>
    public string? SetupVersion { get; init; }

    /// <summary>.NET only: SDK version for global.json.</summary>
    public string? SdkVersion { get; init; }

    /// <summary>.NET only: global.json rollForward policy.</summary>
    public string? SdkRollForward { get; init; }
}
