using Cascade.Validation;

namespace Cascade.Generation.Compatibility;

/// <summary>A conflict or warning about the chosen implementation options and package versions.</summary>
public sealed record CompatibilityIssue
{
    /// <summary>Stable code: CAS-E3xx (blocks generation), CAS-W3xx or CAS-I3xx.</summary>
    public required string Code { get; init; }

    /// <summary>Error issues block generation.</summary>
    public required IssueSeverity Severity { get; init; }

    /// <summary>Affected component; null for global settings.</summary>
    public string? NodeId { get; init; }

    /// <summary>Affected option category, when the issue concerns one.</summary>
    public string? Category { get; init; }

    /// <summary>Affected package, when the issue concerns one.</summary>
    public string? PackageId { get; init; }

    /// <summary>Explanation naming the affected entities.</summary>
    public required string Message { get; init; }

    /// <summary>Document change that resolves the issue, when one exists.</summary>
    public IssueFix? Fix { get; init; }
}
