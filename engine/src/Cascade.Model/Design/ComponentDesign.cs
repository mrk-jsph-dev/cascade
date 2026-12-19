namespace Cascade.Model;

/// <summary>Technical responsibilities of one component.</summary>
public sealed record ComponentDesign
{
    /// <summary>The component.</summary>
    public required string NodeId { get; init; }

    /// <summary>What the component is responsible for.</summary>
    public required IReadOnlyList<string> Responsibilities { get; init; }
}
