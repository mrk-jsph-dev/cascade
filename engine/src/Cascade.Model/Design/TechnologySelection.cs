namespace Cascade.Model;

/// <summary>A technology choice for one capability.</summary>
public sealed record TechnologySelection
{
    /// <summary>Design item id.</summary>
    public required string Id { get; init; }

    /// <summary>Capability the choice covers.</summary>
    public required CapabilityGroup Capability { get; init; }

    /// <summary>Where the choice applies.</summary>
    public required DesignScope Scope { get; init; }

    /// <summary>The chosen technology; present exactly when the decision is confirmed or proposed.</summary>
    public string? Choice { get; init; }

    /// <summary>Provenance of the choice.</summary>
    public required Decision Decision { get; init; }
}
