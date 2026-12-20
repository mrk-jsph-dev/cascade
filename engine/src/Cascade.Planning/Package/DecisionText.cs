using Cascade.Planning.Readiness;

namespace Cascade.Planning.Package;

/// <summary>Plain-language decision provenance, as the package states it next to each value.</summary>
internal static class DecisionText
{
    public static string Status(Decision decision)
    {
        string status = decision.Status switch
        {
            DecisionStatus.Confirmed => decision.Source == DecisionSource.Recommendation ? "Confirmed (recommendation accepted by the user)" : "Confirmed by the user",
            DecisionStatus.Proposed => $"Proposed, not confirmed ({Source(decision.Source)})",
            DecisionStatus.Unresolved => "Unresolved: not decided yet",
            DecisionStatus.Delegated => "Delegated to the coding agent",
            _ => throw new ArgumentOutOfRangeException(nameof(decision)),
        };
        return decision.Strength is { } strength ? $"{status}; {Strength(strength)}" : status;
    }

    public static string? Rationale(Decision decision) =>
        string.IsNullOrWhiteSpace(decision.Rationale) ? null : $"Rationale: {MarkdownText.Text(decision.Rationale)}";

    public static string State(OpenItemState state) => state switch
    {
        OpenItemState.Unresolved => "Unresolved",
        OpenItemState.Unconfirmed => "Proposed, not confirmed",
        OpenItemState.Draft => "Draft connection, meaning not chosen",
        _ => throw new ArgumentOutOfRangeException(nameof(state)),
    };

    private static string Source(DecisionSource? source) => source switch
    {
        DecisionSource.User => "entered by the user",
        DecisionSource.Inherited => "carried over",
        DecisionSource.Default => "filled in by Cascade",
        DecisionSource.Recommendation => "recommended by Cascade",
        null => "source not recorded",
        _ => throw new ArgumentOutOfRangeException(nameof(source)),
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
