using Cascade.Catalog.Data;
using Cascade.Catalog.Practices;
using Cascade.Catalog.Versions;

namespace Cascade.Catalog;

/// <summary>Cross-reference checks run when a <see cref="CatalogSet"/> is created.</summary>
internal static class CatalogIntegrity
{
    private static readonly string[] DatabaseFamilies = ["postgresql", "sqlserver"];

    // Some publishers, Python among them, state only the month in which support ends.
    private static readonly string[] SupportEndFormats = ["yyyy-MM-dd", "yyyy-MM"];

    public static void Check(CatalogSet set)
    {
        DependencyCatalog catalog = set.Dependencies;
        Require(set.Providers.CatalogVersion == catalog.CatalogVersion, "providers.json and catalog.json have different catalog versions.");
        Require(set.Practices.CatalogVersion == catalog.CatalogVersion, "practices.json and catalog.json have different catalog versions.");
        Require(set.Pipeline.CatalogVersion == catalog.CatalogVersion, "pipeline.json and catalog.json have different catalog versions.");
        CheckPipeline(set);

        Unique(catalog.Languages.Select(l => l.Id), "language");
        Unique(catalog.Runtimes.Select(r => r.Id), "runtime");
        CheckLanguages(set);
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
                Require(catalog.FindRuntime(choice.Id) is null, $"Component choice {choice.Id} reuses a runtime id.");
                RequireSource($"Component choice {choice.Id}", choice.Source, choice.VerifiedOn ?? group.VerifiedOn);
                Require(choice.Cloud is null || set.Providers.FindTarget(choice.Cloud) is not null, $"Component choice {choice.Id} names unknown deployment target {choice.Cloud}.");
            }
        }

        foreach (CatalogOption option in catalog.Options)
        {
            Require(catalog.FindCategory(option.Category) is not null, $"Option {option.Id} names unknown category {option.Category}.");
            Require(catalog.FindLanguage(option.Language) is not null, $"Option {option.Id} names unknown language {option.Language}.");
            Require(catalog.FindRuntime(option.Id) is null, $"Option {option.Id} reuses a runtime id.");
            Require(option.Databases is null || (option.Databases.Count > 0 && option.Databases.All(DatabaseFamilies.Contains)), $"Option {option.Id} names an unknown database family.");
            // The .NET options predate sources; every later language states where each option was checked.
            if (option.Language != "dotnet" || option.Source is not null)
            {
                RequireSource($"Option {option.Id}", option.Source, option.VerifiedOn);
            }

            Require(option.Brokers is null || (option.Brokers.Count > 0 && option.Brokers.All(b => set.Providers.Targets.Any(t => t.Find("broker", b) is not null))), $"Option {option.Id} names an unknown broker service.");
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
            foreach (string id in category.Defaults.Keys)
            {
                Require(catalog.FindLanguage(id) is not null, $"Category {category.Id} has a default for unknown language {id}.");
            }

            foreach (LanguageEntry language in catalog.Languages.Where(l => l.Status == SupportStatus.Supported))
            {
                Require(category.Defaults.TryGetValue(language.Id, out string? id), $"Category {category.Id} has no default for {language.Id}.");
                CatalogOption? option = catalog.FindOption(id!);
                Require(option?.Category == category.Id && option.Language == language.Id, $"Category {category.Id} defaults to {id} for {language.Id}, which is not one of its options.");
                Require(option!.Status == SupportStatus.Supported, $"Category {category.Id} defaults to an option that is not supported.");
            }
        }

        foreach (TestedProfile profile in catalog.Profiles)
        {
            Require(profile.Options.Count == catalog.Categories.Count, $"Profile {profile.Id} must choose one option for each category.");
            foreach (CatalogCategory category in catalog.Categories)
            {
                CatalogOption? option = profile.OptionFor(category.Id) is { } id ? catalog.FindOption(id) : null;
                Require(option?.Category == category.Id && option.Language == "dotnet", $"Profile {profile.Id} has no valid .NET option for {category.Id}.");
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

        CheckTargets(set);
        foreach (Practice practice in set.Practices.Practices)
        {
            bool isPattern = practice.Check.Type != PracticeCheckType.Ci;
            Require(!isPattern || (practice.Check.Pattern is not null && practice.Check.Files is { Count: > 0 }), $"Practice {practice.Id} needs files and a pattern.");
        }
    }

    // Every service of a cloud names its source, including the ones components are matched to, and a
    // match is the same service under the same name.
    private static void CheckServices(CatalogSet set)
    {
        Unique(set.Providers.Targets.SelectMany(t => t.Services ?? []).Select(s => s.Id), "cloud service");
        foreach (DeploymentTargetEntry target in set.Providers.Targets.Where(t => t.Status == SupportStatus.Supported && t.Id != "local"))
        {
            Require(target.Services is { Count: > 0 }, $"Target {target.Id} lists no services.");
            foreach (CloudServiceEntry service in target.Services!)
            {
                RequireSource($"{target.Id} service {service.Id}", service.Source, service.VerifiedOn);
                Require(!string.IsNullOrWhiteSpace(service.Note), $"{target.Id} service {service.Id} has no note.");
                Require(CloudServiceEntry.Categories.Contains(service.Category), $"{target.Id} service {service.Id} has the unknown category {service.Category}.");
                Require(CloudServiceEntry.Icons.Contains(service.Icon), $"{target.Id} service {service.Id} has the unknown icon {service.Icon}.");
            }

            foreach (ProviderMapping mapping in target.Mappings)
            {
                CloudServiceEntry? service = target.Services.FirstOrDefault(s => s.Id == mapping.MappingId);
                Require(service is not null && service.Label == mapping.Label && service.Container == mapping.Container, $"{target.Id} hosting {mapping.MappingId} has no service entry with the same name and container setting.");
                Require(mapping.Semantics == "telemetry" || service!.Runs?.Contains(mapping.Semantics) == true, $"{target.Id} service {mapping.MappingId} does not list {mapping.Semantics}.");
            }
        }
    }

    // Every practice names its source, except the steps the user describes.
    private static void CheckPipeline(CatalogSet set)
    {
        PipelineCatalog pipeline = set.Pipeline;
        Unique(pipeline.Platforms.Select(p => p.Id), "pipeline platform");
        foreach (PipelinePlatformEntry platform in pipeline.Platforms)
        {
            RequireSource($"Platform {platform.Id}", platform.Source, platform.VerifiedOn);
        }

        Unique(pipeline.Groups.Select(g => g.Id), "pipeline group");
        Unique(pipeline.Practices.Select(p => p.Id), "pipeline practice");
        foreach (PipelinePractice practice in pipeline.Practices)
        {
            Require(pipeline.Groups.Any(g => g.Id == practice.Group), $"Practice {practice.Id} names unknown group {practice.Group}.");
            Require(PipelinePractice.Icons.Contains(practice.Icon), $"Practice {practice.Id} has the unknown icon {practice.Icon}.");
            Require(PipelinePractice.StageKinds.Contains(practice.StageKind), $"Practice {practice.Id} has the unknown stage kind {practice.StageKind}.");
            Require(practice.Takes is null || PipelinePractice.Inputs.Contains(practice.Takes), $"Practice {practice.Id} takes the unknown input {practice.Takes}.");
            Require(!string.IsNullOrWhiteSpace(practice.Note), $"Practice {practice.Id} has no note.");
            if (practice.Group != PipelinePractice.OwnGroup)
            {
                RequireSource($"Practice {practice.Id}", practice.Source, practice.VerifiedOn);
            }
        }

        foreach (DeploymentTargetEntry target in set.Providers.Targets)
        {
            Require(target.DeploySteps is null || target.DeploySteps.All(id => pipeline.Find(id) is not null), $"Target {target.Id} lists an unknown deploy step.");
        }
    }

    private static void CheckTargets(CatalogSet set)
    {
        CheckServices(set);
        foreach (DeploymentTargetEntry target in set.Providers.Targets)
        {
            Unique(target.Mappings.Select(m => $"{m.Semantics} {m.MappingId}"), $"{target.Id} hosting");
            foreach (ProviderMapping mapping in target.Mappings)
            {
                Require(mapping.NotFor is null || mapping.NotFor.All(id => set.Dependencies.FindComponentChoice(id) is not null), $"Hosting {mapping.MappingId} excludes an unknown choice.");
                Require(mapping.Clients is null || (mapping.Clients.Count > 0 && mapping.Clients.All(id => set.Dependencies.FindOption(id)?.Category == "messaging")), $"Hosting {mapping.MappingId} names an unknown messaging client.");
                // The local and Azure mappings predate sources; every later target states where each service was checked.
                if ((target.Status == SupportStatus.Supported && target.Id is not ("local" or "azure")) || mapping.Source is not null)
                {
                    RequireSource($"{target.Id} hosting {mapping.MappingId}", mapping.Source, mapping.VerifiedOn);
                }
            }
        }
    }

    private static void CheckLanguages(CatalogSet set)
    {
        DependencyCatalog catalog = set.Dependencies;
        foreach (LanguageEntry language in catalog.Languages.Where(l => l.Status == SupportStatus.Supported))
        {
            Require(catalog.Runtimes.Count(r => r.Language == language.Id && r.Status == SupportStatus.Recommended) == 1, $"Language {language.Id} needs exactly one recommended runtime.");
        }

        foreach (RuntimeEntry runtime in catalog.Runtimes)
        {
            Require(catalog.FindLanguage(runtime.Language)?.Status == SupportStatus.Supported, $"Runtime {runtime.Id} names {runtime.Language}, which is not a supported language.");
            Require(DateOnly.TryParseExact(runtime.SupportEnds, SupportEndFormats, out _), $"Runtime {runtime.Id} has an invalid supportEnds date.");
            Require(runtime.Language == "dotnet" || !string.IsNullOrWhiteSpace(runtime.SetupVersion), $"Runtime {runtime.Id} has no setupVersion.");
            RequireSource($"Runtime {runtime.Id}", runtime.Source, runtime.VerifiedOn);
        }

        foreach (ProviderMapping mapping in set.Providers.Targets.SelectMany(t => t.Mappings))
        {
            Require(mapping.Languages is null || (mapping.Languages.Count > 0 && mapping.Languages.All(l => catalog.FindLanguage(l) is not null)), $"Hosting {mapping.MappingId} names an unknown language.");
        }
    }

    private static void RequireSource(string what, string? source, string? verifiedOn)
    {
        Require(Uri.TryCreate(source, UriKind.Absolute, out Uri? uri) && uri.Scheme == Uri.UriSchemeHttps, $"{what} needs an HTTPS source.");
        Require(DateOnly.TryParseExact(verifiedOn, "yyyy-MM-dd", out _), $"{what} has an invalid verifiedOn date.");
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
