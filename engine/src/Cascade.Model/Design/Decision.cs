namespace Cascade.Model;

/// <summary>Where a technical choice came from and whether it is settled.</summary>
public sealed record Decision
{
    /// <summary>Whether the choice is settled.</summary>
    public required DecisionStatus Status { get; init; }

    /// <summary>Where the value came from; absent for unresolved and delegated decisions.</summary>
    public DecisionSource? Source { get; init; }

    /// <summary>How binding the decision is, if stated.</summary>
    public DecisionStrength? Strength { get; init; }

    /// <summary>Why the decision was made, if stated.</summary>
    public string? Rationale { get; init; }
}
