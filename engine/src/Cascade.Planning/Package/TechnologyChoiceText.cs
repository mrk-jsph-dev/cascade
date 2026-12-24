using Cascade.Catalog;

namespace Cascade.Planning.Package;

/// <summary>
/// Names a recorded technology choice by its catalog label, so the plan reads "React 19" rather
/// than a bare id. The id stays beside the label because the canonical document stores it. A choice
/// the catalog does not list is printed as stored.
/// </summary>
internal static class TechnologyChoiceText
{
    /// <summary>The choice's catalog entry: its label, and for a component choice the page it was checked against.</summary>
    /// <param name="capability">The capability the choice records; hosting and language ids are looked up in their own lists first.</param>
    /// <param name="choice">The stored choice id.</param>
    public static (string Label, string? Source, string? VerifiedOn)? Find(CapabilityGroup capability, string choice)
    {
        CatalogSet catalog = CatalogSet.Embedded;
        string? label = capability switch
        {
            CapabilityGroup.Hosting => catalog.Providers.FindTarget(choice)?.Label,
            CapabilityGroup.LanguageFramework => catalog.Dependencies.TargetFrameworks.FirstOrDefault(f => string.Equals(f.Id, choice, StringComparison.Ordinal)) is { } framework ? $"C# · {framework.Label}" : null,
            _ => null,
        } ?? catalog.Dependencies.FindOption(choice)?.Label;
        if (label is not null)
        {
            return (label, null, null);
        }

        return catalog.Dependencies.FindComponentChoice(choice) is var (group, entry) ? (entry.Label, entry.Source, group.VerifiedOn) : null;
    }
}
