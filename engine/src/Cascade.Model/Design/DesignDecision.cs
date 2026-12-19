namespace Cascade.Model;

/// <summary>A recorded architecture decision.</summary>
public sealed record DesignDecision
{
    /// <summary>Design item id.</summary>
    public required string Id { get; init; }

    /// <summary>Short title.</summary>
    public required string Title { get; init; }

    /// <summary>What was decided.</summary>
    public required string Statement { get; init; }

    /// <summary>Why.</summary>
    public required string Rationale { get; init; }

    /// <summary>Lifecycle state.</summary>
    public required DesignDecisionStatus Status { get; init; }

    /// <summary>Components, connections or design items the decision concerns.</summary>
    public required IReadOnlyList<string> RelatedIds { get; init; }
}
