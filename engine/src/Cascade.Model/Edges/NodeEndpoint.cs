namespace Cascade.Model;

/// <summary>An edge end attached to a node.</summary>
public sealed record NodeEndpoint
{
    /// <summary>Node id.</summary>
    public required string NodeId { get; init; }
}
