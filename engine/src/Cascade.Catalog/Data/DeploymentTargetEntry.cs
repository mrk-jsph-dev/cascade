namespace Cascade.Catalog.Data;

/// <summary>A deployment target and its default service mappings.</summary>
public sealed record DeploymentTargetEntry
{
    /// <summary>Target key, matching the document's deployment target value.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>Whether the target can be selected.</summary>
    public required SupportStatus Status { get; init; }

    /// <summary>Why the target cannot be selected, when it cannot.</summary>
    public string? Reason { get; init; }

    /// <summary>Messaging transports the code adapter must support for this target.</summary>
    public required IReadOnlyList<string> RequiredTransports { get; init; }

    /// <summary>Default hosting service per node semantics.</summary>
    public required IReadOnlyList<ProviderMapping> Mappings { get; init; }
}
