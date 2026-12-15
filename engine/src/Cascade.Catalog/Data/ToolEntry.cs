namespace Cascade.Catalog.Data;

/// <summary>A .NET local tool written to the generated tool manifest.</summary>
public sealed record ToolEntry
{
    /// <summary>NuGet package id of the tool.</summary>
    public required string Id { get; init; }

    /// <summary>Command the tool installs.</summary>
    public required string Command { get; init; }

    /// <summary>Pinned version.</summary>
    public required string Version { get; init; }

    /// <summary>SPDX license expression.</summary>
    public required string License { get; init; }
}
