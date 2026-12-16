using Cascade.Validation;

namespace Cascade.Generation.Compatibility;

/// <summary>
/// Descriptors of every compatibility check: code, title, severity and why it matters. The analyzer
/// creates each issue from its descriptor, so an issue's severity can never disagree with the
/// catalog that documents it. Errors (CAS-E3xx) block generation; warnings and information do not.
/// </summary>
public static class CompatibilityRuleCatalog
{
    /// <summary>The selected code ecosystem has no generator in this build.</summary>
    public static readonly RuleDescriptor AdapterUnavailable = Error(
        "CAS-E301",
        "Ecosystem not available",
        "Only ecosystems with a generator in this build can be exported; anything else would produce no code.");

    /// <summary>The selected deployment target is not supported.</summary>
    public static readonly RuleDescriptor TargetUnavailable = Error(
        "CAS-E302",
        "Deployment target not available",
        "Cascade only generates deployment files for targets it can verify. Other targets are listed so you can see what is planned.");

    /// <summary>A category or option id is not in the catalog.</summary>
    public static readonly RuleDescriptor UnknownOption = Error(
        "CAS-E303",
        "Unknown option",
        "The generator only knows the options in its catalog. An unknown one usually comes from a document made with a different version of Cascade.");

    /// <summary>A known option is not selectable in this release.</summary>
    public static readonly RuleDescriptor OptionUnavailable = Error(
        "CAS-E304",
        "Option not available",
        "Options that are listed but not yet supported have no templates behind them, so generation cannot use them.");

    /// <summary>Chosen options require or exclude each other.</summary>
    public static readonly RuleDescriptor OptionConflict = Error(
        "CAS-E305",
        "Options that do not work together",
        "Some libraries depend on another choice, or cannot be combined with it. Generating such a mix would not build.");

    /// <summary>A component's options match no tested profile.</summary>
    public static readonly RuleDescriptor UntestedCombination = Error(
        "CAS-E306",
        "Combination not tested",
        "Cascade only generates library combinations that its CI builds, tests and runs end to end. An untested mix could fail in ways nobody has checked.");

    /// <summary>A pinned package version is blocked, usually for a security advisory.</summary>
    public static readonly RuleDescriptor BlockedVersion = Error(
        "CAS-E307",
        "Blocked package version",
        "This version has a known security problem or another serious defect, so the generated project must not use it.");

    /// <summary>A pinned package version is outside the tested releases.</summary>
    public static readonly RuleDescriptor UntestedRelease = Error(
        "CAS-E308",
        "Version outside the tested releases",
        "Only versions the catalog lists as tested are known to build and pass the generated tests; a different release line may change behaviour or APIs.");

    /// <summary>A pinned package version does not support the target framework.</summary>
    public static readonly RuleDescriptor UnsupportedFramework = Error(
        "CAS-E309",
        "Version does not support the target framework",
        "A package version built for another .NET version cannot be restored into the generated projects.");

    /// <summary>Package dependency ranges in one project cannot all be satisfied.</summary>
    public static readonly RuleDescriptor UnresolvableDependencies = Error(
        "CAS-E310",
        "Dependencies cannot be restored",
        "Two packages in the same project need incompatible versions of a shared dependency, so the project would fail to restore.");

    /// <summary>Projects need different versions of one centrally managed package.</summary>
    public static readonly RuleDescriptor CentralVersionConflict = Error(
        "CAS-E311",
        "Different versions of one package",
        "The generated solution manages package versions in one place, so every project must use the same version of a package.");

    /// <summary>A package's license is not recognized.</summary>
    public static readonly RuleDescriptor UnknownLicense = Error(
        "CAS-E312",
        "Unrecognized license",
        "Using a package whose license terms are unknown could create legal obligations nobody has reviewed.");

    /// <summary>A package pin is not a valid version string.</summary>
    public static readonly RuleDescriptor InvalidVersion = Error(
        "CAS-E314",
        "Not a version",
        "A pinned version must be a valid version number, or the package cannot be restored.");

    /// <summary>The document names another catalog version than the one in this build.</summary>
    public static readonly RuleDescriptor CatalogVersionMismatch = Warning(
        "CAS-W301",
        "Different catalog version",
        "The document was made with another dependency catalog. This build uses its own, so versions and advisories may differ from what was chosen before.");

    /// <summary>A component overrides a category that does not apply to it.</summary>
    public static readonly RuleDescriptor IgnoredOverride = Warning(
        "CAS-W302",
        "Override has no effect",
        "The component does not use this kind of library, so the override changes nothing and can mislead readers of the design.");

    /// <summary>A pinned version is an untested patch of a tested release.</summary>
    public static readonly RuleDescriptor UntestedPatch = Warning(
        "CAS-W303",
        "Untested patch version",
        "Patch releases usually only fix bugs, but this one has not been through Cascade's generated-project tests.");

    /// <summary>A pinned version is listed but not verified by the generated-project matrix.</summary>
    public static readonly RuleDescriptor UnverifiedVersion = Warning(
        "CAS-W304",
        "Version not verified",
        "The catalog lists this version, but Cascade's CI has not yet built and run generated projects with it.");

    /// <summary>A license carries obligations or restrictions.</summary>
    public static readonly RuleDescriptor LicenseObligation = Warning(
        "CAS-W305",
        "License with obligations",
        "Copyleft, commercial and development-only licenses are allowed but come with terms you need to meet before shipping.");

    /// <summary>A package version has a known advisory.</summary>
    public static readonly RuleDescriptor KnownAdvisory = Warning(
        "CAS-W306",
        "Known security advisory",
        "A published advisory affects this version. Check whether it applies to how you use the package, or move to a fixed version.");

    /// <summary>A package pin is not referenced by any generated project.</summary>
    public static readonly RuleDescriptor UnusedPin = Warning(
        "CAS-W307",
        "Unused version pin",
        "A pin for a package nothing uses has no effect and can hide which versions are really in the solution.");

    /// <summary>A pinned version is tested but not the recommended one.</summary>
    public static readonly RuleDescriptor NotRecommendedVersion = Info(
        "CAS-I301",
        "Tested, not recommended",
        "The version works, but the recommended one has newer fixes.");

    /// <summary>Every descriptor: errors, then warnings, then information, each ordered by code.</summary>
    public static IReadOnlyList<RuleDescriptor> All { get; } =
    [
        AdapterUnavailable, TargetUnavailable, UnknownOption, OptionUnavailable, OptionConflict, UntestedCombination,
        BlockedVersion, UntestedRelease, UnsupportedFramework, UnresolvableDependencies, CentralVersionConflict,
        UnknownLicense, InvalidVersion,
        CatalogVersionMismatch, IgnoredOverride, UntestedPatch, UnverifiedVersion, LicenseObligation, KnownAdvisory, UnusedPin,
        NotRecommendedVersion,
    ];

    private static RuleDescriptor Error(string code, string title, string rationale) => Create(code, title, IssueSeverity.Error, rationale);

    private static RuleDescriptor Warning(string code, string title, string rationale) => Create(code, title, IssueSeverity.Warning, rationale);

    private static RuleDescriptor Info(string code, string title, string rationale) => Create(code, title, IssueSeverity.Info, rationale);

    private static RuleDescriptor Create(string code, string title, IssueSeverity severity, string rationale) =>
        new() { Code = code, Title = title, Scope = RuleScope.Generation, Severity = severity, Rationale = rationale };
}
