using Cascade.Catalog.Data;
using Cascade.Model;

namespace Cascade.Catalog.Resolution;

/// <summary>
/// Finds recorded technology and hosting choices that do not fit their component: made for another
/// language, or without support for a database the component connects to. The editor avoids these;
/// imported and shared designs, and designs edited by hand, can still contain them.
/// </summary>
public static class TechnologyFit
{
    /// <summary>Every misfit, by component and then by choice, in document order.</summary>
    /// <param name="document">The design to check.</param>
    /// <param name="catalog">The catalog its choices come from.</param>
    /// <param name="nameOf">How a message names a component; its display name when null.</param>
    public static IReadOnlyList<TechnologyMisfit> Misfits(CascadeDocument document, CatalogSet catalog, Func<Node, string>? nameOf = null)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(catalog);
        IReadOnlyList<HostingResource> hosting = HostingResource.Of(document.Design.Delivery);
        var misfits = new List<TechnologyMisfit>();
        for (int n = 0; n < document.Nodes.Count; n++)
        {
            Node node = document.Nodes[n];
            if (ProfileResolver.KindOf(node) is null)
            {
                continue;
            }

            string name = nameOf?.Invoke(node) ?? node.Name;
            string? language = ComponentLanguage.Of(document, node, catalog);
            if (language is null && ComponentLanguage.Implied(document, node, catalog) is { Count: > 1 } several)
            {
                misfits.Add(new(n, null, null, $"{name} has choices for {List([.. several.Select(l => Label(l, catalog))])}, but no language is chosen."));
            }

            for (int t = 0; t < document.Design.Technologies.Count; t++)
            {
                TechnologySelection selection = document.Design.Technologies[t];
                if (selection.Scope.Level != ScopeLevel.Component || selection.Scope.TargetId != node.Id
                    || selection.Choice is not { } choice || catalog.Dependencies.FindOption(choice) is not { } option)
                {
                    continue;
                }

                if (language is not null && option.Language != language)
                {
                    misfits.Add(new(n, t, null, WrongLanguage(option.Label, option.Language, name, language, catalog)));
                }
                else if (UnsupportedFamily(document, node, option) is { } family)
                {
                    string note = option.DatabasesNote is null ? string.Empty : " " + option.DatabasesNote;
                    misfits.Add(new(n, t, null, $"{option.Label} does not support {FamilyLabel(family)}, which {name} connects to.{note}"));
                }
            }

            foreach (HostingResource resource in hosting)
            {
                if (language is not null && resource.NodeId == node.Id && ComponentLanguage.HostingOf(resource, catalog) is { Languages: { } languages } mapping
                    && !languages.Contains(language, StringComparer.Ordinal))
                {
                    misfits.Add(new(n, null, resource.ServiceIndex, WrongLanguage(mapping.Label, languages[0], name, language, catalog)));
                }
            }
        }

        return misfits;
    }

    private static string WrongLanguage(string choice, string choiceLanguage, string name, string language, CatalogSet catalog) =>
        $"{choice} is for {Label(choiceLanguage, catalog)}, but {name} uses {Label(language, catalog)}.";

    /// <summary>"A and B", or "A, B and C".</summary>
    private static string List(IReadOnlyList<string> labels) => $"{string.Join(", ", labels.SkipLast(1))} and {labels[^1]}";

    private static string Label(string language, CatalogSet catalog) => catalog.Dependencies.FindLanguage(language)?.Label ?? language;

    private static DatabaseFamily? UnsupportedFamily(CascadeDocument document, Node node, CatalogOption option)
    {
        if (option.Databases is not { } supported)
        {
            return null;
        }

        foreach (PersistenceEdge edge in document.Edges.OfType<PersistenceEdge>().Where(e => e.Source.NodeId == node.Id))
        {
            if (document.Nodes.FirstOrDefault(d => d.Id == edge.Target.NodeId) is DatabaseNode database && !supported.Contains(FamilyKey(database.Spec.Family), StringComparer.Ordinal))
            {
                return database.Spec.Family;
            }
        }

        return null;
    }

    private static string FamilyKey(DatabaseFamily family) => family == DatabaseFamily.SqlServer ? "sqlserver" : "postgresql";

    private static string FamilyLabel(DatabaseFamily family) => family == DatabaseFamily.SqlServer ? "SQL Server" : "PostgreSQL";
}
