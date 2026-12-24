using Cascade.Planning.Readiness;

namespace Cascade.Planning.Package;

/// <summary>How settled a decision is, in the words the package uses next to each value.</summary>
internal static class DecisionText
{
    /// <summary>How settled a decision is. <paramref name="chosen"/> is false when it has no value, so there is nothing to confirm.</summary>
    public static string Status(Decision decision, bool chosen = true)
    {
        string status = decision.Status switch
        {
            DecisionStatus.Confirmed => "Confirmed",
            DecisionStatus.Proposed => chosen ? $"Proposed, not confirmed{Origin(decision.Source)}" : "Not decided yet",
            DecisionStatus.Unresolved => "Not decided yet",
            DecisionStatus.Delegated => "Left to the coding agent",
            _ => throw new ArgumentOutOfRangeException(nameof(decision)),
        };
        return decision.Strength is { } strength ? $"{status}; {Strength(strength)}" : status;
    }

    public static string? Rationale(Decision decision) =>
        string.IsNullOrWhiteSpace(decision.Rationale) ? null : $"Reason: {MarkdownText.Text(decision.Rationale)}";

    public static string State(OpenItemState state) => state switch
    {
        OpenItemState.Unresolved => "Not decided yet",
        OpenItemState.Unconfirmed => "Proposed, not confirmed",
        OpenItemState.Draft => "Not decided yet",
        _ => throw new ArgumentOutOfRangeException(nameof(state)),
    };

    // Tells a value somebody typed from one that was filled in for them and may never have been looked at.
    private static string Origin(DecisionSource? source) => source switch
    {
        DecisionSource.Default or DecisionSource.Recommendation => "; a suggested default",
        DecisionSource.Inherited => "; carried over from an earlier version",
        _ => string.Empty,
    };

    private static string Strength(DecisionStrength strength) => strength switch
    {
        DecisionStrength.Required => "required",
        DecisionStrength.Recommended => "recommended",
        DecisionStrength.Optional => "optional",
        DecisionStrength.Preference => "a preference",
        _ => throw new ArgumentOutOfRangeException(nameof(strength)),
    };
}
