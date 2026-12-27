namespace Cascade.Catalog.Data;

/// <summary>A service of a cloud that a cloud design can place, with the official page it was checked against.</summary>
public sealed record CloudServiceEntry
{
    /// <summary>Key recorded in the design; the same as the mapping's when a component can run on it.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Label { get; init; }

    /// <summary>What it is for: one of <see cref="Categories"/>.</summary>
    public required string Category { get; init; }

    /// <summary>The generic icon it is drawn with: one of <see cref="Icons"/>.</summary>
    public required string Icon { get; init; }

    /// <summary>Semantics of the components it can run, as mappings name them; null when it runs none.</summary>
    public IReadOnlyList<string>? Runs { get; init; }

    /// <summary>Whether it runs the component's container, so replica bounds and ingress apply.</summary>
    public bool Container { get; init; }

    /// <summary>Whether it is a variant of another entry, valid in a design but not offered on its own.</summary>
    public bool Hidden { get; init; }

    /// <summary>The official page (HTTPS) it was checked against.</summary>
    public required string Source { get; init; }

    /// <summary>Date (YYYY-MM-DD) of that check.</summary>
    public required string VerifiedOn { get; init; }

    /// <summary>What it is, and limits worth knowing before choosing it.</summary>
    public required string Note { get; init; }

    /// <summary>Every category, in the order the palette lists them.</summary>
    public static IReadOnlyList<string> Categories { get; } = ["compute", "data", "messaging", "network", "security", "ai", "monitoring"];

    /// <summary>Every icon: component kinds and the icons of custom components.</summary>
    public static IReadOnlyList<string> Icons { get; } =
    [
        "service", "worker", "gateway", "function", "webApp", "broker", "database", "cache", "objectStorage", "cdn",
        "identityProvider", "modelProvider", "modelGateway", "vectorIndex", "agent", "globe", "lock", "chart",
    ];
}
