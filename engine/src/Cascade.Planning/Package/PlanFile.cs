namespace Cascade.Planning.Package;

/// <summary>A file in the plan package.</summary>
public sealed record PlanFile
{
    /// <summary>Path relative to the package root directory, forward slashes.</summary>
    public required string Path { get; init; }

    /// <summary>UTF-8 text content with LF line endings.</summary>
    public required string Content { get; init; }
}
