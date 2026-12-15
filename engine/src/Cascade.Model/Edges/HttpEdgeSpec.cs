namespace Cascade.Model;

/// <summary>Settings of an http edge.</summary>
public sealed record HttpEdgeSpec
{
    /// <summary>Overrides the caller's resilience timeout for this connection, in milliseconds.</summary>
    public int? TimeoutMs { get; init; }
}
