namespace Cascade.Catalog.Data;

/// <summary>
/// Technology choices for components that Cascade describes but does not generate references for
/// (web and mobile apps, functions, identity providers, object storage, CDNs). Each group records one
/// design capability for the kinds it applies to. Choices are recorded in the plan as the designer's
/// technical intent; they are not dependency pins.
/// </summary>
public sealed record ComponentChoiceGroup
{
    /// <summary>Stable identifier of the group.</summary>
    public required string Id { get; init; }

    /// <summary>The design capability a choice records, as the schema names it (for example <c>language-framework</c>).</summary>
    public required string Capability { get; init; }

    /// <summary>Component kinds the group applies to, as the schema names them.</summary>
    public required IReadOnlyList<string> AppliesTo { get; init; }

    /// <summary>Display label of the choice row.</summary>
    public required string Label { get; init; }

    /// <summary>One-sentence explanation shown with the row.</summary>
    public required string Description { get; init; }

    /// <summary>Date (YYYY-MM-DD) the options and their sources were last checked.</summary>
    public required string VerifiedOn { get; init; }

    /// <summary>The options, in display order.</summary>
    public required IReadOnlyList<ComponentChoice> Options { get; init; }
}
