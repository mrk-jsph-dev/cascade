namespace Cascade.Model;

/// <summary>A component the designer names and describes. Exported as custom.</summary>
public sealed record CustomNode : DescriptiveNode
{
    /// <summary>What it is and how it is drawn.</summary>
    public required CustomSpec Spec { get; init; }
}
