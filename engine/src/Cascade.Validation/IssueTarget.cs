namespace Cascade.Validation;

/// <summary>Where an issue is located in the document.</summary>
public sealed record IssueTarget
{
    /// <summary>Component the issue belongs to, when there is one; the UI focuses it.</summary>
    public string? NodeId { get; init; }

    /// <summary>Connection the issue belongs to, when there is one.</summary>
    public string? EdgeId { get; init; }

    /// <summary>Cloud service the issue belongs to, when there is one.</summary>
    public string? ServiceId { get; init; }

    /// <summary>Connection between cloud services the issue belongs to, when there is one.</summary>
    public string? CloudConnectionId { get; init; }

    /// <summary>Pipeline stage the issue belongs to, when there is one.</summary>
    public string? StageId { get; init; }

    /// <summary>JSON Pointer (RFC 6901) to the offending value.</summary>
    public required string Path { get; init; }
}
