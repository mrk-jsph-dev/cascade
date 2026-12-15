namespace Cascade.Generation.Pipeline;

/// <summary>One generated file and where it came from.</summary>
public sealed record ManifestFile
{
    /// <summary>Path inside the archive's root folder.</summary>
    public required string Path { get; init; }

    /// <summary>Template that produced the file; empty for files written by code.</summary>
    public required string TemplateId { get; init; }

    /// <summary>Architecture nodes the file implements.</summary>
    public required IReadOnlyList<string> NodeIds { get; init; }

    /// <summary>UTF-8 size in bytes.</summary>
    public required int Bytes { get; init; }

    /// <summary>SHA-256 of the UTF-8 content, lowercase hex.</summary>
    public required string Sha256 { get; init; }
}
