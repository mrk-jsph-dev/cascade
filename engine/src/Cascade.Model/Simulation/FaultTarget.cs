namespace Cascade.Model;

/// <summary>Target of a fault: exactly one of a node or an edge.</summary>
public sealed record FaultTarget
{
    /// <summary>Target node, if the fault targets a node.</summary>
    public string? NodeId { get; init; }

    /// <summary>Target edge, if the fault targets an edge.</summary>
    public string? EdgeId { get; init; }
}
