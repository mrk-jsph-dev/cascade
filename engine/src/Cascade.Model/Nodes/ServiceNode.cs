namespace Cascade.Model;

/// <summary>Business service with HTTP or message-triggered operations.</summary>
public sealed record ServiceNode : Node
{
    /// <summary>Settings.</summary>
    public required ServiceSpec Spec { get; init; }

    /// <summary>Parameters of the former simulation, kept from older documents.</summary>
    public ProcessingSim? Sim { get; init; }
}
