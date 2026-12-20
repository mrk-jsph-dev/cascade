using System.Text.Json.Serialization;

namespace Cascade.Planning.Readiness;

/// <summary>How far a design is from being a planning input.</summary>
public enum ReadinessLevel
{
    /// <summary>The validator reports blocking model errors.</summary>
    [JsonStringEnumMemberName("contradiction")]
    Contradiction,

    /// <summary>No components yet, or some connections have no chosen meaning.</summary>
    [JsonStringEnumMemberName("conceptual-draft")]
    ConceptualDraft,

    /// <summary>Every connection has a kind, but decisions are open.</summary>
    [JsonStringEnumMemberName("configured")]
    Configured,

    /// <summary>Nothing is open. Delegated decisions do not count as open: the coding agent settles them while planning.</summary>
    [JsonStringEnumMemberName("planning-ready")]
    PlanningReady,
}
