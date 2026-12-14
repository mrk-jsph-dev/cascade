namespace Cascade.Model;

/// <summary>Background processor driven by messages.</summary>
public sealed record WorkerNode : Node
{
    /// <summary>Generated and simulated settings.</summary>
    public required WorkerSpec Spec { get; init; }

    /// <summary>Simulation-only parameters.</summary>
    public required ProcessingSim Sim { get; init; }
}
