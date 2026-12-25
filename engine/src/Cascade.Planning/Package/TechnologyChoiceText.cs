using Cascade.Catalog;

namespace Cascade.Planning.Package;

/// <summary>
/// Names a recorded technology choice by its catalog label, so the plan reads "React 19" rather
/// than a bare id. The id stays beside the label because the canonical document stores it. A choice
/// the catalog does not list is printed as stored.
/// </summary>
internal static class TechnologyChoiceText
{
    /// <summary>The choice's catalog entry: its label, and the page it was checked against when the catalog names one.</summary>
    /// <param name="capability">The capability the choice records; hosting and language ids are looked up in their own lists first.</param>
    /// <param name="choice">The stored choice id.</param>
    public static (string Label, string? Source, string? VerifiedOn)? Find(CapabilityGroup capability, string choice)
    {
        CatalogSet catalog = CatalogSet.Embedded;
        if (capability == CapabilityGroup.Hosting && catalog.Providers.FindTarget(choice) is { } target)
        {
            return (target.Label, null, null);
        }

        if (capability == CapabilityGroup.LanguageFramework && catalog.Dependencies.FindRuntime(choice) is { } runtime)
        {
            return (runtime.Label, runtime.Source, runtime.VerifiedOn);
        }

        if (catalog.Dependencies.FindOption(choice) is { } option)
        {
            return (option.Label, option.Source, option.VerifiedOn);
        }

        return catalog.Dependencies.FindComponentChoice(choice) is var (group, entry) ? (entry.Label, entry.Source, entry.VerifiedOn ?? group.VerifiedOn) : null;
    }
}
