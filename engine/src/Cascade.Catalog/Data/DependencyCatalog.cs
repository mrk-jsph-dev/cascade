namespace Cascade.Catalog.Data;

/// <summary>
/// Curated packages, options and tested profiles for generated code. Versions are a dated
/// snapshot: advisories are those known on <see cref="AdvisorySnapshotDate"/>, not live data.
/// </summary>
public sealed record DependencyCatalog
{
    /// <summary>Editor hint naming the JSON Schema of the file; ignored by the engine.</summary>
    [System.Text.Json.Serialization.JsonPropertyName("$schema")]
    public string? Schema { get; init; }

    /// <summary>Catalog version, recorded in documents' implementation settings.</summary>
    public required string CatalogVersion { get; init; }

    /// <summary>Date the advisory data was taken, ISO 8601.</summary>
    public required string AdvisorySnapshotDate { get; init; }

    /// <summary>Languages for services, workers and gateways, supported or planned.</summary>
    public required IReadOnlyList<LanguageEntry> Languages { get; init; }

    /// <summary>Runtime releases of the supported languages, in display order.</summary>
    public required IReadOnlyList<RuntimeEntry> Runtimes { get; init; }

    /// <summary>Option categories.</summary>
    public required IReadOnlyList<CatalogCategory> Categories { get; init; }

    /// <summary>Options of all categories.</summary>
    public required IReadOnlyList<CatalogOption> Options { get; init; }

    /// <summary>Technology choices for described component kinds (web and mobile apps, functions and managed services).</summary>
    public required IReadOnlyList<ComponentChoiceGroup> ComponentChoices { get; init; }

    /// <summary>Tested combinations of options.</summary>
    public required IReadOnlyList<TestedProfile> Profiles { get; init; }

    /// <summary>Packages and their versions.</summary>
    public required IReadOnlyList<CatalogPackage> Packages { get; init; }

    /// <summary>Local .NET tools.</summary>
    public required IReadOnlyList<ToolEntry> Tools { get; init; }

    /// <summary>Container images.</summary>
    public required IReadOnlyList<ImageEntry> Images { get; init; }

    /// <summary>Finds a category by key.</summary>
    public CatalogCategory? FindCategory(string id) =>
        Categories.FirstOrDefault(c => string.Equals(c.Id, id, StringComparison.Ordinal));

    /// <summary>Finds an option by key.</summary>
    public CatalogOption? FindOption(string id) =>
        Options.FirstOrDefault(o => string.Equals(o.Id, id, StringComparison.Ordinal));

    /// <summary>Finds a component choice by id, with its group; null when the catalog does not list it.</summary>
    /// <param name="id">The choice id stored in the design.</param>
    public (ComponentChoiceGroup Group, ComponentChoice Choice)? FindComponentChoice(string id)
    {
        foreach (ComponentChoiceGroup group in ComponentChoices)
        {
            foreach (ComponentChoice choice in group.Options)
            {
                if (string.Equals(choice.Id, id, StringComparison.Ordinal))
                {
                    return (group, choice);
                }
            }
        }

        return null;
    }

    /// <summary>Finds a package by id, ignoring case as NuGet does.</summary>
    public CatalogPackage? FindPackage(string id) =>
        Packages.FirstOrDefault(p => string.Equals(p.Id, id, StringComparison.OrdinalIgnoreCase));

    /// <summary>Finds an image by key.</summary>
    /// <exception cref="KeyNotFoundException">The catalog has no such image.</exception>
    public ImageEntry Image(string id) =>
        Images.FirstOrDefault(i => string.Equals(i.Id, id, StringComparison.Ordinal))
        ?? throw new KeyNotFoundException($"The catalog has no image '{id}'.");

    /// <summary>Finds a tool by package id.</summary>
    /// <exception cref="KeyNotFoundException">The catalog has no such tool.</exception>
    public ToolEntry Tool(string id) =>
        Tools.FirstOrDefault(t => string.Equals(t.Id, id, StringComparison.Ordinal))
        ?? throw new KeyNotFoundException($"The catalog has no tool '{id}'.");

    /// <summary>Finds a language by key.</summary>
    public LanguageEntry? FindLanguage(string id) =>
        Languages.FirstOrDefault(l => string.Equals(l.Id, id, StringComparison.Ordinal));

    /// <summary>Finds a runtime by the id a design stores.</summary>
    public RuntimeEntry? FindRuntime(string id) =>
        Runtimes.FirstOrDefault(r => string.Equals(r.Id, id, StringComparison.Ordinal));

    /// <summary>The recommended runtime of a language.</summary>
    /// <exception cref="InvalidOperationException">The language has no recommended runtime.</exception>
    public RuntimeEntry RecommendedRuntime(string languageId) =>
        Runtimes.First(r => r.Language == languageId && r.Status == SupportStatus.Recommended);

    /// <summary>The recommended version of a package.</summary>
    /// <exception cref="KeyNotFoundException">The catalog has no such package.</exception>
    public string RecommendedVersion(string packageId) =>
        (FindPackage(packageId) ?? throw new KeyNotFoundException($"The catalog has no package '{packageId}'."))
        .Versions.First(v => v.Status == VersionStatus.Recommended).Version;
}
