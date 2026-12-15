namespace Cascade.Model;

/// <summary>Settings of a traffic source.</summary>
public sealed record TrafficSourceSpec
{
    /// <summary>
    /// Operation the generated requests invoke, reached through the source's http edge (and any
    /// gateways).
    /// </summary>
    public string? OperationId { get; init; }
}
