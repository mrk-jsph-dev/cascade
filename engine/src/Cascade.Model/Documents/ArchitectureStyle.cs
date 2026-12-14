using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Overall architecture style of a document.</summary>
public enum ArchitectureStyle
{
    /// <summary>Services communicate mainly through a message broker.</summary>
    [JsonStringEnumMemberName("event-driven")]
    EventDriven,

    /// <summary>Independently deployed services that call each other over HTTP.</summary>
    [JsonStringEnumMemberName("microservices")]
    Microservices,

    /// <summary>One deployable with internal module boundaries.</summary>
    [JsonStringEnumMemberName("modular-monolith")]
    ModularMonolith,
}
