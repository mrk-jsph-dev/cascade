namespace Cascade.Model;

/// <summary>A scoped non-functional requirement.</summary>
/// <remarks>A mechanism does not guarantee the quality attribute it targets.</remarks>
public sealed record QualityRequirement
{
    /// <summary>Design item id.</summary>
    public required string Id { get; init; }

    /// <summary>Quality dimension.</summary>
    public required QualityDimension Attribute { get; init; }

    /// <summary>Where the requirement applies.</summary>
    public required DesignScope Scope { get; init; }

    /// <summary>The requirement in words.</summary>
    public required string Requirement { get; init; }

    /// <summary>Measurable objective, if the user supplied one.</summary>
    public QualityTarget? Target { get; init; }

    /// <summary>Architectural mechanisms meant to meet the requirement.</summary>
    public required IReadOnlyList<string> Mechanisms { get; init; }

    /// <summary>Implementation requirements.</summary>
    public required IReadOnlyList<string> Implementation { get; init; }

    /// <summary>Verification criteria.</summary>
    public required IReadOnlyList<string> Verification { get; init; }

    /// <summary>Provenance of the requirement.</summary>
    public required Decision Decision { get; init; }
}
