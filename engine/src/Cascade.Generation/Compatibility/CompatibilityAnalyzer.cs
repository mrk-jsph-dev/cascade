using Cascade.Catalog;
using Cascade.Catalog.Data;
using Cascade.Catalog.Licensing;
using Cascade.Catalog.Resolution;
using Cascade.Catalog.Versions;
using Cascade.Generation.Planning;
using Cascade.Validation;

namespace Cascade.Generation.Compatibility;

/// <summary>
/// Rule-based compatibility checks over resolved profiles and the package plan. There is no
/// solver: each rule inspects the effective choices directly and reports a conflict with the
/// smallest document change that resolves it.
/// </summary>
/// <remarks>
/// Checked, in order: adapter and deployment-target status, catalog version, option existence
/// and status, option requires/conflicts, tested combinations, package versions (catalog status,
/// untested patches, target framework, advisories), dependency ranges between referenced
/// packages, the central-package-management single-version rule, licenses and unused pins.
/// </remarks>
public static class CompatibilityAnalyzer
{
    private const string GlobalScope = "global";

    /// <summary>Analyzes a document's implementation settings.</summary>
    public static CompatibilityReport Analyze(
        CascadeDocument document,
        CatalogSet catalogSet,
        IReadOnlyList<NodeProfile> profiles,
        IReadOnlyList<PlannedProject> plan)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(catalogSet);
        ArgumentNullException.ThrowIfNull(profiles);
        ArgumentNullException.ThrowIfNull(plan);
        DependencyCatalog catalog = catalogSet.Dependencies;
        var issues = new List<CompatibilityIssue>();

        CheckTargets(document, catalogSet, issues);
        List<ProfileMatch> matches = CheckOptions(document, catalog, profiles, issues);
        List<PackageUse> uses = BuildGraph(catalog, profiles, plan, document.Implementation.Global.PackageVersions);
        CheckVersions(document, catalog, uses, issues);
        CheckRanges(catalog, uses, issues);
        CheckCentralVersions(uses, issues);
        CheckLicenses(catalog, document, uses, issues);
        CheckUnusedPins(document, uses, issues);

        return new CompatibilityReport
        {
            Issues = [.. issues
                .Distinct()
                .OrderBy(i => i.Severity)
                .ThenBy(i => i.Code, StringComparer.Ordinal)
                .ThenBy(i => i.NodeId ?? string.Empty, StringComparer.Ordinal)
                .ThenBy(i => i.PackageId ?? string.Empty, StringComparer.Ordinal)
                .ThenBy(i => i.Message, StringComparer.Ordinal)],
            Packages = uses,
            Profiles = matches,
        };
    }

    /// <summary>
    /// The single version Directory.Packages.props pins per package. Only meaningful when the
    /// report has no CAS-E311 conflicts; otherwise the first project's version is returned.
    /// </summary>
    public static IReadOnlyList<(string PackageId, string Version)> CentralVersions(CompatibilityReport report)
    {
        ArgumentNullException.ThrowIfNull(report);
        return [.. report.Packages
            .GroupBy(u => u.PackageId, StringComparer.OrdinalIgnoreCase)
            .Select(g => (g.First().PackageId, g.First().Version))
            .OrderBy(p => p.PackageId, StringComparer.OrdinalIgnoreCase)];
    }

    private static void CheckTargets(CascadeDocument document, CatalogSet catalogSet, List<CompatibilityIssue> issues)
    {
        DependencyCatalog catalog = catalogSet.Dependencies;
        string ecosystem = document.Implementation.Global.Ecosystem switch { Ecosystem.Dotnet => "dotnet", _ => "unknown" };
        AdapterEntry? adapter = catalog.Adapters.FirstOrDefault(a => a.Id == ecosystem);
        if (adapter is null || adapter.Status is not (SupportStatus.Supported or SupportStatus.Recommended))
        {
            issues.Add(Issue(CompatibilityRuleCatalog.AdapterUnavailable, $"The {adapter?.Label ?? ecosystem} adapter is not available: {adapter?.Reason ?? "unknown ecosystem"}."));
        }

        string target = document.Implementation.Deployment.Target switch
        {
            DeploymentTarget.Local => "local",
            DeploymentTarget.Azure => "azure",
            DeploymentTarget.Aws => "aws",
            DeploymentTarget.Gcp => "gcp",
            _ => "unknown",
        };
        DeploymentTargetEntry? entry = catalogSet.Providers.FindTarget(target);
        if (entry is null || entry.Status is not (SupportStatus.Supported or SupportStatus.Recommended))
        {
            issues.Add(Issue(
                CompatibilityRuleCatalog.TargetUnavailable,
                $"Deployment target {entry?.Label ?? target} is not available: {entry?.Reason ?? "unknown target"}.",
                fix: Fix("Deploy locally with Docker Compose", FixCommands.SetDeploymentTarget, ("target", "local"))));
        }

        if (document.Implementation.CatalogVersion != catalog.CatalogVersion)
        {
            issues.Add(Issue(
                CompatibilityRuleCatalog.CatalogVersionMismatch,
                $"The document refers to catalog {document.Implementation.CatalogVersion}; this build ships catalog {catalog.CatalogVersion}, which is used instead.",
                fix: Fix($"Use catalog {catalog.CatalogVersion}", FixCommands.SetCatalogVersion, ("version", catalog.CatalogVersion))));
        }
    }

    private static List<ProfileMatch> CheckOptions(
        CascadeDocument document,
        DependencyCatalog catalog,
        IReadOnlyList<NodeProfile> profiles,
        List<CompatibilityIssue> issues)
    {
        foreach (OptionChoice choice in document.Implementation.Global.Options)
        {
            CheckChoice(catalog, choice.Category, choice.Option, null, GlobalScope, issues);
        }

        var matches = new List<ProfileMatch>();
        foreach (NodeProfile profile in profiles)
        {
            string name = NodeName(document, profile.NodeId);
            foreach (string category in profile.IgnoredOverrides)
            {
                issues.Add(Issue(
                    CompatibilityRuleCatalog.IgnoredOverride,
                    $"{name} overrides {category}, which does not apply to it and has no effect.",
                    profile.NodeId,
                    category,
                    fix: Fix("Remove the override", FixCommands.ClearOverrideOption, ("nodeId", profile.NodeId), ("category", category))));
            }

            bool valid = true;
            foreach (ResolvedOption option in profile.Options.Where(o => o.Provenance == Provenance.Overridden))
            {
                valid &= CheckChoice(catalog, option.Category, option.Option, profile.NodeId, profile.NodeId, issues);
            }

            valid &= profile.Options.All(o => catalog.FindOption(o.Option) is { } found && found.Category == o.Category && IsSelectable(found.Status));
            if (!valid)
            {
                matches.Add(new ProfileMatch(profile.NodeId, []));
                continue;
            }

            valid &= CheckRequiresAndConflicts(catalog, profile, name, issues);
            List<string> covering = [.. catalog.Profiles
                .Where(p => profile.Options.All(o => p.OptionFor(o.Category) == o.Option))
                .Select(p => p.Id)];
            matches.Add(new ProfileMatch(profile.NodeId, covering));
            if (valid && covering.Count == 0)
            {
                TestedProfile nearest = catalog.Profiles
                    .OrderBy(p => profile.Options.Count(o => p.OptionFor(o.Category) != o.Option))
                    .First();
                bool overridden = profile.Options.Any(o => o.Provenance == Provenance.Overridden);
                string chosen = string.Join(", ", profile.Options.Select(o => catalog.FindOption(o.Option)!.Label));
                issues.Add(Issue(
                    CompatibilityRuleCatalog.UntestedCombination,
                    $"{name} combines {chosen}, which no tested profile covers. The nearest tested profile is {nearest.Label}.",
                    profile.NodeId,
                    fix: Fix(
                        $"Apply {nearest.Label}",
                        FixCommands.ApplyProfile,
                        ("profileId", nearest.Id),
                        ("scope", overridden ? profile.NodeId : GlobalScope))));
            }
        }

        return matches;
    }

    private static bool CheckChoice(DependencyCatalog catalog, string categoryId, string optionId, string? nodeId, string scope, List<CompatibilityIssue> issues)
    {
        CatalogCategory? category = catalog.FindCategory(categoryId);
        if (category is null)
        {
            issues.Add(Issue(
                CompatibilityRuleCatalog.UnknownOption,
                $"Unknown option category {categoryId}.",
                nodeId,
                categoryId,
                fix: nodeId is null ? null : Fix("Remove the override", FixCommands.ClearOverrideOption, ("nodeId", nodeId), ("category", categoryId))));
            return false;
        }

        CatalogOption? option = catalog.FindOption(optionId);
        IssueFix useDefault = Fix(
            $"Use {catalog.FindOption(category.DefaultOption)!.Label}",
            FixCommands.SetImplementationOption,
            ("scope", scope),
            ("category", category.Id),
            ("option", category.DefaultOption));
        if (option is null || option.Category != category.Id)
        {
            issues.Add(Issue(CompatibilityRuleCatalog.UnknownOption, $"{category.Label} has no option {optionId}.", nodeId, category.Id, fix: useDefault));
            return false;
        }

        if (!IsSelectable(option.Status))
        {
            issues.Add(Issue(CompatibilityRuleCatalog.OptionUnavailable, $"{category.Label} option {option.Label} is not available: {option.Reason ?? "not supported"}.", nodeId, category.Id, fix: useDefault));
            return false;
        }

        return true;
    }

    private static bool CheckRequiresAndConflicts(DependencyCatalog catalog, NodeProfile profile, string name, List<CompatibilityIssue> issues)
    {
        bool valid = true;
        var chosen = profile.Options.Select(o => o.Option).ToHashSet(StringComparer.Ordinal);
        foreach (ResolvedOption resolved in profile.Options)
        {
            CatalogOption option = catalog.FindOption(resolved.Option)!;
            foreach (string required in option.Requires.Where(r => !chosen.Contains(r)))
            {
                CatalogOption needed = catalog.FindOption(required)!;
                issues.Add(Issue(
                    CompatibilityRuleCatalog.OptionConflict,
                    $"{option.Label} on {name} requires {needed.Label}.",
                    profile.NodeId,
                    needed.Category,
                    fix: Fix($"Use {needed.Label}", FixCommands.SetImplementationOption, ("scope", profile.NodeId), ("category", needed.Category), ("option", needed.Id))));
                valid = false;
            }

            foreach (string conflict in option.Conflicts.Where(chosen.Contains))
            {
                issues.Add(Issue(CompatibilityRuleCatalog.OptionConflict, $"{option.Label} on {name} conflicts with {catalog.FindOption(conflict)!.Label}.", profile.NodeId, option.Category));
                valid = false;
            }
        }

        return valid;
    }

    private static List<PackageUse> BuildGraph(
        DependencyCatalog catalog,
        IReadOnlyList<NodeProfile> profiles,
        IReadOnlyList<PlannedProject> plan,
        IReadOnlyList<PackagePin> globalPins)
    {
        var uses = new List<PackageUse>();
        foreach (PlannedProject project in plan)
        {
            NodeProfile? profile = project.NodeId is null ? null : profiles.FirstOrDefault(p => p.NodeId == project.NodeId);
            foreach (string packageId in project.Packages)
            {
                CatalogPackage package = catalog.FindPackage(packageId)!;
                (string version, Provenance provenance) = EffectiveVersion(catalog, packageId, profile, globalPins);
                PackageVersionEntry? entry = package.Versions.FirstOrDefault(v =>
                    SemanticVersion.TryParse(version, out SemanticVersion? parsed) && SemanticVersion.Parse(v.Version) == parsed);
                uses.Add(new PackageUse
                {
                    Project = project.Name,
                    NodeId = project.NodeId,
                    PackageId = package.Id,
                    Version = version,
                    Provenance = provenance,
                    Status = entry?.Status,
                    License = package.License,
                    LicenseClass = LicensePolicy.Classify(package.License),
                    Advisories = entry?.Advisories ?? [],
                });
            }
        }

        return [.. uses
            .OrderBy(u => u.Project, StringComparer.Ordinal)
            .ThenBy(u => u.PackageId, StringComparer.OrdinalIgnoreCase)];
    }

    private static (string Version, Provenance Provenance) EffectiveVersion(
        DependencyCatalog catalog,
        string packageId,
        NodeProfile? profile,
        IReadOnlyList<PackagePin> globalPins)
    {
        if (profile?.Pins.FirstOrDefault(p => string.Equals(p.PackageId, packageId, StringComparison.OrdinalIgnoreCase)) is { } pin)
        {
            return (pin.Version, pin.Provenance);
        }

        // Shared and test projects follow the global pins only; component overrides cannot reach them.
        return globalPins.LastOrDefault(p => string.Equals(p.PackageId, packageId, StringComparison.OrdinalIgnoreCase)) is { } global
            ? (global.Version, Provenance.Inherited)
            : (catalog.RecommendedVersion(packageId), Provenance.Default);
    }

    private static void CheckVersions(CascadeDocument document, DependencyCatalog catalog, List<PackageUse> uses, List<CompatibilityIssue> issues)
    {
        string framework = catalog.RecommendedFramework.Id;
        // A global pin is reported once, not once per project using the package.
        IEnumerable<PackageUse> pinned = uses
            .Where(u => u.Provenance != Provenance.Default)
            .DistinctBy(u => (u.PackageId.ToUpperInvariant(), u.Version, u.Provenance == Provenance.Overridden ? u.NodeId : null));
        foreach (PackageUse use in pinned)
        {
            string scope = use.Provenance == Provenance.Overridden ? use.NodeId! : GlobalScope;
            string? nodeId = use.Provenance == Provenance.Overridden ? use.NodeId : null;
            string where = nodeId is null ? "globally" : $"for {NodeName(document, nodeId)}";
            CatalogPackage package = catalog.FindPackage(use.PackageId)!;
            string recommended = catalog.RecommendedVersion(use.PackageId);
            IssueFix reset = Fix($"Use {recommended}", FixCommands.RemovePackagePin, ("scope", scope), ("packageId", use.PackageId));

            if (!SemanticVersion.TryParse(use.Version, out SemanticVersion? version))
            {
                issues.Add(Issue(CompatibilityRuleCatalog.InvalidVersion, $"{use.PackageId} is pinned {where} to {use.Version}, which is not a version.", nodeId, packageId: use.PackageId, fix: reset));
                continue;
            }

            PackageVersionEntry? entry = package.Versions.FirstOrDefault(v => SemanticVersion.Parse(v.Version) == version);
            if (entry is null)
            {
                bool sameMinor = package.Versions
                    .Where(v => v.Status is VersionStatus.Recommended or VersionStatus.Tested)
                    .Any(v => SemanticVersion.Parse(v.Version).SameMinor(version));
                if (sameMinor && !version.IsPrerelease)
                {
                    issues.Add(Issue(CompatibilityRuleCatalog.UntestedPatch, $"{use.PackageId} {use.Version} ({where}) is an untested patch of a tested release.", nodeId, packageId: use.PackageId, fix: reset));
                }
                else
                {
                    issues.Add(Issue(CompatibilityRuleCatalog.UntestedRelease, $"{use.PackageId} {use.Version} ({where}) is outside the tested releases; the catalog recommends {recommended}.", nodeId, packageId: use.PackageId, fix: reset));
                }

                continue;
            }

            if (entry.Status == VersionStatus.Blocked)
            {
                string advisories = entry.Advisories.Count == 0 ? string.Empty : $" Known advisories as of {catalog.AdvisorySnapshotDate}: {string.Join(", ", entry.Advisories.Select(a => $"{a.Id} ({a.Severity.ToString().ToLowerInvariant()})"))}.";
                issues.Add(Issue(CompatibilityRuleCatalog.BlockedVersion, $"{use.PackageId} {use.Version} ({where}) is blocked.{advisories}", nodeId, packageId: use.PackageId, fix: reset));
                continue;
            }

            if (!entry.Tfms.Contains(framework, StringComparer.Ordinal))
            {
                issues.Add(Issue(CompatibilityRuleCatalog.UnsupportedFramework, $"{use.PackageId} {use.Version} ({where}) does not support {framework}.", nodeId, packageId: use.PackageId, fix: reset));
            }

            if (entry.Status == VersionStatus.Untested)
            {
                issues.Add(Issue(CompatibilityRuleCatalog.UnverifiedVersion, $"{use.PackageId} {use.Version} ({where}) has not been verified by the generated-project matrix.", nodeId, packageId: use.PackageId, fix: reset));
            }
            else if (entry.Status == VersionStatus.Tested)
            {
                issues.Add(Issue(CompatibilityRuleCatalog.NotRecommendedVersion, $"{use.PackageId} {use.Version} ({where}) is tested; {recommended} is recommended.", nodeId, packageId: use.PackageId));
            }

            foreach (Advisory advisory in entry.Advisories)
            {
                issues.Add(Issue(CompatibilityRuleCatalog.KnownAdvisory, $"{use.PackageId} {use.Version} has advisory {advisory.Id} ({advisory.Severity.ToString().ToLowerInvariant()}): {advisory.Summary}", nodeId, packageId: use.PackageId, fix: reset));
            }
        }
    }

    private static void CheckRanges(DependencyCatalog catalog, List<PackageUse> uses, List<CompatibilityIssue> issues)
    {
        foreach (IGrouping<string, PackageUse> project in uses.GroupBy(u => u.Project, StringComparer.Ordinal))
        {
            var constraints = new Dictionary<string, List<(string From, VersionRange Range)>>(StringComparer.OrdinalIgnoreCase);
            foreach (PackageUse use in project)
            {
                if (!SemanticVersion.TryParse(use.Version, out SemanticVersion? version))
                {
                    continue;
                }

                AddConstraint(constraints, use.PackageId, $"{use.PackageId} {use.Version}", VersionRange.Parse($"[{version}]"));
                // Dependencies of a version the catalog does not list are unknown; only its own exact
                // version constrains the graph.
                PackageVersionEntry? entry = catalog.FindPackage(use.PackageId)!.Versions.FirstOrDefault(v => SemanticVersion.Parse(v.Version) == version);
                foreach (PackageRequirement requirement in entry?.Requires ?? [])
                {
                    AddConstraint(constraints, requirement.PackageId, $"{use.PackageId} {use.Version}", VersionRange.Parse(requirement.Range));
                }
            }

            foreach ((string dependency, List<(string From, VersionRange Range)> ranges) in constraints.OrderBy(c => c.Key, StringComparer.OrdinalIgnoreCase))
            {
                VersionRange? combined = VersionRange.All;
                foreach ((_, VersionRange range) in ranges)
                {
                    combined = combined?.Intersect(range);
                }

                if (combined is null)
                {
                    string detail = string.Join("; ", ranges.Select(r => $"{r.From} needs {dependency} {r.Range}"));
                    issues.Add(Issue(CompatibilityRuleCatalog.UnresolvableDependencies, $"{project.Key} cannot restore: {detail}.", project.First().NodeId, packageId: dependency));
                }
            }
        }
    }

    private static void AddConstraint(Dictionary<string, List<(string, VersionRange)>> constraints, string packageId, string from, VersionRange range)
    {
        if (!constraints.TryGetValue(packageId, out List<(string, VersionRange)>? list))
        {
            list = [];
            constraints[packageId] = list;
        }

        list.Add((from, range));
    }

    private static void CheckCentralVersions(List<PackageUse> uses, List<CompatibilityIssue> issues)
    {
        foreach (IGrouping<string, PackageUse> package in uses.GroupBy(u => u.PackageId, StringComparer.OrdinalIgnoreCase))
        {
            List<string> versions = [.. package.Select(u => u.Version).Distinct(StringComparer.OrdinalIgnoreCase)];
            if (versions.Count < 2)
            {
                continue;
            }

            string detail = string.Join(", ", package.Select(u => $"{u.Project} {u.Version}"));
            foreach (PackageUse overridden in package.Where(u => u.Provenance == Provenance.Overridden).DistinctBy(u => u.NodeId))
            {
                issues.Add(Issue(
                    CompatibilityRuleCatalog.CentralVersionConflict,
                    $"Central package management pins one version of {package.Key} per solution, but projects need different ones: {detail}.",
                    overridden.NodeId,
                    packageId: package.Key,
                    fix: Fix("Use the solution-wide version", FixCommands.RemovePackagePin, ("scope", overridden.NodeId!), ("packageId", overridden.PackageId))));
            }
        }
    }

    private static void CheckLicenses(DependencyCatalog catalog, CascadeDocument document, List<PackageUse> uses, List<CompatibilityIssue> issues)
    {
        foreach (PackageUse use in uses.DistinctBy(u => u.PackageId))
        {
            switch (use.LicenseClass)
            {
                case LicenseClass.Unknown:
                    issues.Add(Issue(CompatibilityRuleCatalog.UnknownLicense, $"{use.PackageId} has an unrecognized license ({use.License}); review it before use.", packageId: use.PackageId));
                    break;
                case LicenseClass.WeakCopyleft or LicenseClass.StrongCopyleft or LicenseClass.Commercial:
                    issues.Add(Issue(CompatibilityRuleCatalog.LicenseObligation, $"{use.PackageId} is licensed {use.License} ({Describe(use.LicenseClass)}).", packageId: use.PackageId));
                    break;
                default:
                    break;
            }
        }

        if (document.Nodes.OfType<DatabaseNode>().Any(d => d.Spec.Family == DatabaseFamily.SqlServer))
        {
            ImageEntry image = catalog.Image("sqlserver");
            issues.Add(Issue(CompatibilityRuleCatalog.LicenseObligation, $"The local SQL Server container ({image.Reference}) runs the Developer edition, which is licensed for development and testing only."));
        }
    }

    private static void CheckUnusedPins(CascadeDocument document, List<PackageUse> uses, List<CompatibilityIssue> issues)
    {
        var used = uses.Select(u => u.PackageId).ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (PackagePin pin in document.Implementation.Global.PackageVersions.Where(p => !used.Contains(p.PackageId)))
        {
            issues.Add(Issue(
                CompatibilityRuleCatalog.UnusedPin,
                $"{pin.PackageId} is pinned globally but no generated project references it.",
                packageId: pin.PackageId,
                fix: Fix("Remove the pin", FixCommands.RemovePackagePin, ("scope", GlobalScope), ("packageId", pin.PackageId))));
        }

        foreach (NodeOverride nodeOverride in document.Implementation.Overrides)
        {
            foreach (PackagePin pin in nodeOverride.PackageVersions.Where(p => !uses.Any(u => u.NodeId == nodeOverride.NodeId && string.Equals(u.PackageId, p.PackageId, StringComparison.OrdinalIgnoreCase))))
            {
                issues.Add(Issue(
                    CompatibilityRuleCatalog.UnusedPin,
                    $"{pin.PackageId} is pinned for {NodeName(document, nodeOverride.NodeId)}, which does not reference it.",
                    nodeOverride.NodeId,
                    packageId: pin.PackageId,
                    fix: Fix("Remove the pin", FixCommands.RemovePackagePin, ("scope", nodeOverride.NodeId), ("packageId", pin.PackageId))));
            }
        }
    }

    private static string Describe(LicenseClass value) => value switch
    {
        LicenseClass.WeakCopyleft => "weak copyleft: changes to the package's own files must be shared",
        LicenseClass.StrongCopyleft => "strong copyleft: obligations may extend to the whole program",
        LicenseClass.Commercial => "vendor terms",
        _ => value.ToString(),
    };

    private static bool IsSelectable(SupportStatus status) => status is SupportStatus.Supported or SupportStatus.Recommended;

    private static string NodeName(CascadeDocument document, string nodeId) =>
        document.Nodes.FirstOrDefault(n => n.Id == nodeId)?.Name ?? nodeId;

    private static CompatibilityIssue Issue(RuleDescriptor rule, string message, string? nodeId = null, string? category = null, string? packageId = null, IssueFix? fix = null) =>
        new() { Code = rule.Code, Severity = rule.Severity, Message = message, NodeId = nodeId, Category = category, PackageId = packageId, Fix = fix };

    internal static IssueFix Fix(string label, string command, params (string Name, string Value)[] arguments)
    {
        var sorted = new SortedDictionary<string, string>(StringComparer.Ordinal);
        foreach ((string name, string value) in arguments)
        {
            sorted.Add(name, value);
        }

        return new IssueFix { Label = label, Command = command, Arguments = sorted };
    }
}
