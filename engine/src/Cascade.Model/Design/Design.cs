namespace Cascade.Model;

/// <summary>Semantic technical intent of a document.</summary>
/// <remarks>Cascade records these decisions and never changes them on its own.</remarks>
public sealed record Design
{
    /// <summary>System-level intent.</summary>
    public required SystemDesign System { get; init; }

    /// <summary>Component responsibilities.</summary>
    public required IReadOnlyList<ComponentDesign> Components { get; init; }

    /// <summary>Per-application structure specifications.</summary>
    public required IReadOnlyList<ApplicationDesign> Applications { get; init; }

    /// <summary>Technology selections.</summary>
    public required IReadOnlyList<TechnologySelection> Technologies { get; init; }

    /// <summary>Engineering patterns.</summary>
    public required IReadOnlyList<PatternSelection> Patterns { get; init; }

    /// <summary>Scoped non-functional requirements.</summary>
    public required IReadOnlyList<QualityRequirement> QualityRequirements { get; init; }

    /// <summary>Recorded architecture decisions.</summary>
    public required IReadOnlyList<DesignDecision> Decisions { get; init; }

    /// <summary>Constraints.</summary>
    public required IReadOnlyList<DesignNote> Constraints { get; init; }

    /// <summary>Assumptions.</summary>
    public required IReadOnlyList<DesignNote> Assumptions { get; init; }

    /// <summary>Deployment and pipeline intent.</summary>
    public required Delivery Delivery { get; init; }
}
