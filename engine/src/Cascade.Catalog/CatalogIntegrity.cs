using Cascade.Catalog.Data;
using Cascade.Catalog.Practices;
using Cascade.Catalog.Versions;

namespace Cascade.Catalog;

/// <summary>Cross-reference checks run when a <see cref="CatalogSet"/> is created.</summary>
internal static class CatalogIntegrity
{
    public static void Check(CatalogSet set)
    {
        DependencyCatalog catalog = set.Dependencies;
        Require(set.Providers.CatalogVersion == catalog.CatalogVersion, "providers.json and catalog.json have different catalog versions.");
        Require(set.Practices.CatalogVersion == catalog.CatalogVersion, "practices.json and catalog.json have different catalog versions.");
        Require(catalog.TargetFrameworks.Count(f => f.Status == SupportStatus.Recommended) == 1, "Exactly one target framework must be recommended.");

        Unique(catalog.Categories.Select(c => c.Id), "category");
        Unique(catalog.Options.Select(o => o.Id), "option");
        Unique(catalog.Profiles.Select(p => p.Id), "profile");
        Unique(catalog.Packages.Select(p => p.Id.ToUpperInvariant()), "package");
        Unique(catalog.Images.Select(i => i.Id), "image");
        Unique(set.Providers.Targets.Select(t => t.Id), "deployment target");
        Unique(set.Practices.Practices.Select(p => p.Id), "practice");

        Unique(catalog.ComponentChoices.Select(g => g.Id), "component choice group");
        Unique(catalog.ComponentChoices.SelectMany(g => g.Options).Select(o => o.Id), "component choice");
        foreach (ComponentChoiceGroup group in catalog.ComponentChoices)
        {
            Require(group.AppliesTo.Count > 0, $"Component choice group {group.Id} applies to no component kind.");
            Require(group.Options.Count > 0, $"Component choice group {group.Id} has no options.");
            Require(DateOnly.TryParseExact(group.VerifiedOn, "yyyy-MM-dd", out _), $"Component choice group {group.Id} has an invalid verifiedOn date.");
            foreach (ComponentChoice choice in group.Options)
            {
                // A choice id is stored in the design, so it must not also name a dependency option.
                Require(catalog.FindOption(choice.Id) is null, $"Component choice {choice.Id} reuses a dependency option id.");
                Require(Uri.TryCreate(choice.Source, UriKind.Absolute, out Uri? source) && source.Scheme == Uri.UriSchemeHttps, $"Component choice {choice.Id} needs an HTTPS source.");
            }
        }

        foreach (CatalogOption option in catalog.Options)
        {
            Require(catalog.FindCategory(option.Category) is not null, $"Option {option.Id} names unknown category {option.Category}.");
            foreach (string id in option.Requires.Concat(option.Conflicts))
            {
                Require(catalog.FindOption(id) is not null, $"Option {option.Id} refers to unknown option {id}.");
            }

            foreach (string packageId in option.Packages)
            {
                Require(catalog.FindPackage(packageId) is not null, $"Option {option.Id} uses unknown package {packageId}.");
            }
        }

        foreach (CatalogCategory category in catalog.Categories)
        {
            CatalogOption? option = catalog.FindOption(category.DefaultOption);
            Require(option?.Category == category.Id, $"Category {category.Id} defaults to {category.DefaultOption}, which is not one of its options.");
            Require(option!.Status == SupportStatus.Supported, $"Category {category.Id} defaults to an option that is not supported.");
        }

        foreach (TestedProfile profile in catalog.Profiles)
        {
            Require(profile.Options.Count == catalog.Categories.Count, $"Profile {profile.Id} must choose one option for each category.");
            foreach (CatalogCategory category in catalog.Categories)
            {
                CatalogOption? option = profile.OptionFor(category.Id) is { } id ? catalog.FindOption(id) : null;
                Require(option?.Category == category.Id, $"Profile {profile.Id} has no valid option for {category.Id}.");
            }
        }

        foreach (CatalogPackage package in catalog.Packages)
        {
            Require(package.Versions.Count(v => v.Status == VersionStatus.Recommended) == 1, $"Package {package.Id} needs exactly one recommended version.");
            foreach (PackageVersionEntry version in package.Versions)
            {
                Require(SemanticVersion.TryParse(version.Version, out _), $"Package {package.Id} lists invalid version {version.Version}.");
                foreach (PackageRequirement requirement in version.Requires)
                {
                    Require(VersionRange.TryParse(requirement.Range, out _), $"Package {package.Id} {version.Version} has invalid range {requirement.Range}.");
                }
            }
        }

        foreach (Practice practice in set.Practices.Practices)
        {
            bool isPattern = practice.Check.Type != PracticeCheckType.Ci;
            Require(!isPattern || (practice.Check.Pattern is not null && practice.Check.Files is { Count: > 0 }), $"Practice {practice.Id} needs files and a pattern.");
        }
    }

    private static void Unique(IEnumerable<string> ids, string what)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (string id in ids)
        {
            Require(seen.Add(id), $"Duplicate {what} id {id}.");
        }
    }

    private static void Require(bool condition, string message)
    {
        if (!condition)
        {
            throw new CatalogFormatException(message);
        }
    }
}
