using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>A Cascade architecture document, the single source of truth for simulation and planning.</summary>
public sealed record CascadeDocument
{
    /// <summary>Always "cascade.architecture".</summary>
    public required string Format { get; init; }

    /// <summary>Schema version; the engine accepts only the current version.</summary>
    public required int SchemaVersion { get; init; }

    /// <summary>Document id.</summary>
    public required string Id { get; init; }

    /// <summary>Display name.</summary>
    public required string Name { get; init; }

    /// <summary>Free-text description.</summary>
    public required string Description { get; init; }

    /// <summary>Architecture style, or null while unresolved; <see cref="SystemDesign.StyleDecision"/> records its provenance.</summary>
    /// <remarks>Written even when null, because the schema requires the property.</remarks>
    [JsonIgnore(Condition = JsonIgnoreCondition.Never)]
    public required ArchitectureStyle? Style { get; init; }

    /// <summary>Creation instant, ISO 8601 UTC. Kept as text so it round-trips exactly.</summary>
    public required string CreatedAt { get; init; }

    /// <summary>Last modification instant, ISO 8601 UTC.</summary>
    public required string UpdatedAt { get; init; }

    /// <summary>Versions of the app and engine that created the document.</summary>
    public required CreatedWith CreatedWith { get; init; }

    /// <summary>Components.</summary>
    public required IReadOnlyList<Node> Nodes { get; init; }

    /// <summary>Connections between components.</summary>
    public required IReadOnlyList<Edge> Edges { get; init; }

    /// <summary>Visual groups of components.</summary>
    public required IReadOnlyList<Group> Groups { get; init; }

    /// <summary>Data shapes exchanged between components.</summary>
    public required IReadOnlyList<Contract> Contracts { get; init; }

    /// <summary>Pages in display order, each with its own layout and annotations; never affects simulation.</summary>
    public required IReadOnlyList<Page> Pages { get; init; }

    /// <summary>Simulation scenarios.</summary>
    public required SimulationSettings Simulation { get; init; }

    /// <summary>Code generation and deployment choices.</summary>
    public required ImplementationSettings Implementation { get; init; }

    /// <summary>Semantic technical intent; never affects simulation or generation.</summary>
    public required Design Design { get; init; }
}
