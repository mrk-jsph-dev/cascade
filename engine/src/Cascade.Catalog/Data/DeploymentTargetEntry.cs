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

    /// <summary>Heading for the components that run as containers; null when the target has no delivery design.</summary>
    public string? ContainerGroup { get; init; }

    /// <summary>Steps a new deploy stage starts with, as the document stores them.</summary>
    public IReadOnlyList<string>? DeploySteps { get; init; }

    /// <summary>Messaging transports the code adapter must support for this target.</summary>
    public required IReadOnlyList<string> RequiredTransports { get; init; }

    /// <summary>Default hosting service per node semantics.</summary>
    public required IReadOnlyList<ProviderMapping> Mappings { get; init; }

    /// <summary>The services a cloud design can place; null when the target is not a cloud.</summary>
    public IReadOnlyList<CloudServiceEntry>? Services { get; init; }

    /// <summary>Whether every mapping names the page it was checked against.</summary>
    [System.Text.Json.Serialization.JsonIgnore]
    public bool IsSourced => Mappings.All(m => m.Source is not null);

    /// <summary>The mapping with this id for a component with <paramref name="semantics"/>, or null.</summary>
    public ProviderMapping? Find(string semantics, string mappingId) =>
        Mappings.FirstOrDefault(m => m.MappingId == mappingId && m.Semantics == semantics);
}
