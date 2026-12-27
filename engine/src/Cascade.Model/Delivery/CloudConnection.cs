namespace Cascade.Model;

/// <summary>A connection between two cloud services. It carries no protocol semantics.</summary>
public sealed record CloudConnection
{
    /// <summary>Stable id, unique among the cloud connections.</summary>
    public required string Id { get; init; }

    /// <summary>The service it starts at.</summary>
    public required string From { get; init; }

    /// <summary>The service it ends at.</summary>
    public required string To { get; init; }

    /// <summary>What it is for, in the user's own words.</summary>
    public string? Label { get; init; }
}
