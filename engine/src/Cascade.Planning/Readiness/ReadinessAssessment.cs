namespace Cascade.Planning.Readiness;

/// <summary>Readiness of a design as a planning input. Derived from the document and its validation report; nothing is stored.</summary>
public sealed record ReadinessAssessment
{
    /// <summary>Overall level.</summary>
    public required ReadinessLevel Level { get; init; }

    /// <summary>Number of decisions left to the coding agent. They do not count as open.</summary>
    public required int Delegated { get; init; }

    /// <summary>Number of blocking model errors.</summary>
    public required int Contradictions { get; init; }

    /// <summary>Open items in document order: style, draft connections, applications, technologies, patterns, quality requirements.</summary>
    public required IReadOnlyList<OpenItem> Open { get; init; }
}
