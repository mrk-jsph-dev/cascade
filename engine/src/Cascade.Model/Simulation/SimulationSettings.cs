namespace Cascade.Model;

/// <summary>Simulation scenarios of a document.</summary>
public sealed record SimulationSettings
{
    /// <summary>Saved scenarios.</summary>
    public required IReadOnlyList<Scenario> Scenarios { get; init; }

    /// <summary>Scenario selected in the editor, if any.</summary>
    public string? ActiveScenarioId { get; init; }
}
