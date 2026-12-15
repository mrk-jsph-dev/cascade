namespace Cascade.Catalog.Practices;

/// <summary>Machine-readable verification of a practice.</summary>
public sealed record PracticeCheck
{
    /// <summary>Kind of check.</summary>
    public required PracticeCheckType Type { get; init; }

    /// <summary>File-name globs (<c>*</c> wildcard) selecting the files a pattern check reads.</summary>
    public IReadOnlyList<string>? Files { get; init; }

    /// <summary>.NET regular expression of a pattern check.</summary>
    public string? Pattern { get; init; }

    /// <summary>What a CI check runs.</summary>
    public string? Description { get; init; }
}
