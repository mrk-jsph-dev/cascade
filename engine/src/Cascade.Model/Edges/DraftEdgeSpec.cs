namespace Cascade.Model;

/// <summary>Settings of a draft connection.</summary>
public sealed record DraftEdgeSpec
{
    /// <summary>What the user means by the connection, in their own words.</summary>
    public string? Intent { get; init; }
}
