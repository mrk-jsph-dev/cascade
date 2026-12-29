namespace Cascade.Model;

/// <summary>Background processor driven by messages.</summary>
public sealed record WorkerNode : Node
{
    /// <summary>Settings.</summary>
    public required WorkerSpec Spec { get; init; }

    /// <summary>Parameters of the former simulation, kept from older documents.</summary>
    public ProcessingSim? Sim { get; init; }
}
