using Cascade.Catalog.Data;
using Cascade.Model;

namespace Cascade.Catalog.Resolution;

/// <summary>Finds the language a service, worker or gateway is written in, from what the design records.</summary>
/// <remarks>
/// The recorded runtime decides. Without one, the component's language-specific choices and hosting
/// decide when they all belong to one language, so a design that records EF Core but no runtime
/// counts as .NET. The web app applies the same rule; both are checked against
/// packages/model/fixtures/technology/component-languages.json.
/// </remarks>
public static class ComponentLanguage
{
    /// <summary>The language key, or null when the design does not settle it.</summary>
    public static string? Of(CascadeDocument document, Node node, CatalogSet catalog)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(node);
        ArgumentNullException.ThrowIfNull(catalog);
        if (ProfileResolver.KindOf(node) is null)
        {
            return null;
        }

        if (RecordedRuntime(document, node, catalog.Dependencies) is { } runtime)
        {
            return runtime.Language;
        }

        IReadOnlyList<string> implied = Implied(document, node, catalog);
        return implied.Count == 1 ? implied[0] : null;
    }

    /// <summary>The catalog runtime recorded for the component, or null.</summary>
    public static RuntimeEntry? RecordedRuntime(CascadeDocument document, Node node, DependencyCatalog catalog)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(node);
        ArgumentNullException.ThrowIfNull(catalog);
        return Selections(document, node)
            .Where(t => t.Capability == CapabilityGroup.LanguageFramework && t.Choice is not null)
            .Select(t => catalog.FindRuntime(t.Choice!))
            .FirstOrDefault(r => r is not null);
    }

    /// <summary>Languages the component's options and hosting are for, in catalog order.</summary>
    internal static IReadOnlyList<string> Implied(CascadeDocument document, Node node, CatalogSet catalog)
    {
        var found = new HashSet<string>(StringComparer.Ordinal);
        foreach (TechnologySelection selection in Selections(document, node))
        {
            if (selection.Choice is { } choice && catalog.Dependencies.FindOption(choice) is { } option)
            {
                found.Add(option.Language);
            }
        }

        foreach (HostingResource resource in HostingResource.Of(document.Design.Delivery).Where(r => r.NodeId == node.Id))
        {
            if (HostingOf(resource, catalog)?.Languages is { Count: 1 } languages)
            {
                found.Add(languages[0]);
            }
        }

        return [.. catalog.Dependencies.Languages.Select(l => l.Id).Where(found.Contains)];
    }

    /// <summary>The catalog mapping a hosting entry names, or null.</summary>
    internal static ProviderMapping? HostingOf(HostingResource resource, CatalogSet catalog) => resource.MappingId is { } id
        ? catalog.Providers.Targets.SelectMany(t => t.Mappings).FirstOrDefault(m => m.MappingId == id)
        : null;

    /// <summary>Technology choices recorded for the component itself, in document order.</summary>
    internal static IEnumerable<TechnologySelection> Selections(CascadeDocument document, Node node) =>
        document.Design.Technologies.Where(t => t.Scope.Level == ScopeLevel.Component && t.Scope.TargetId == node.Id);
}
