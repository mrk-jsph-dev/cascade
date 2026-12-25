using Cascade.Catalog.Data;
using Cascade.Model;

namespace Cascade.Catalog.Resolution;

/// <summary>
/// Computes each generated component's effective profile: <c>override ?? global ?? catalog default</c>
/// per relevant category, plus pinned package versions with the same precedence.
/// </summary>
/// <remarks>
/// A category is relevant when the catalog applies it to the node kind and the node uses what
/// it controls: data access only with a persistence edge, messaging only with a publish or
/// consume edge, the cache client only with a cache edge. Irrelevant categories are left out, so
/// a profile lists only choices that change generated code.
/// </remarks>
public static class ProfileResolver
{
    /// <summary>The language profiles resolve for; the document's ecosystem setting allows only .NET.</summary>
    private const string DotnetLanguage = "dotnet";

    /// <summary>Resolves profiles for the gateway, service and worker nodes, in document order.</summary>
    public static IReadOnlyList<NodeProfile> Resolve(CascadeDocument document, DependencyCatalog catalog)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(catalog);
        ImplementationProfile global = document.Implementation.Global;
        var profiles = new List<NodeProfile>();
        foreach (Node node in document.Nodes)
        {
            if (KindOf(node) is not { } kind)
            {
                continue;
            }

            NodeOverride? nodeOverride = document.Implementation.Overrides
                .FirstOrDefault(o => string.Equals(o.NodeId, node.Id, StringComparison.Ordinal));
            var relevant = new HashSet<string>(StringComparer.Ordinal);
            var options = new List<ResolvedOption>();
            foreach (CatalogCategory category in catalog.Categories)
            {
                if (!category.AppliesTo.Contains(kind, StringComparer.Ordinal) || !Uses(document, node, category.Id))
                {
                    continue;
                }

                relevant.Add(category.Id);
                options.Add(Choose(category, global.Options, nodeOverride?.Options));
            }

            profiles.Add(new NodeProfile
            {
                NodeId = node.Id,
                NodeKind = kind,
                Options = options,
                Pins = MergePins(global.PackageVersions, nodeOverride?.PackageVersions),
                IgnoredOverrides = [.. (nodeOverride?.Options ?? [])
                    .Select(o => o.Category)
                    .Where(c => !relevant.Contains(c))
                    .Distinct(StringComparer.Ordinal)
                    .Order(StringComparer.Ordinal)],
            });
        }

        return profiles;
    }

    /// <summary>Document kind name of nodes that become projects; null for the others.</summary>
    public static string? KindOf(Node node) => node switch
    {
        GatewayNode => "gateway",
        ServiceNode => "service",
        WorkerNode => "worker",
        _ => null,
    };

    private static bool Uses(CascadeDocument document, Node node, string category) => category switch
    {
        "persistence" => document.Edges.OfType<PersistenceEdge>().Any(e => e.Source.NodeId == node.Id),
        "cache" => document.Edges.OfType<CacheEdge>().Any(e => e.Source.NodeId == node.Id),
        "messaging" => document.Edges.OfType<PublishEdge>().Any(e => e.Source.NodeId == node.Id)
            || document.Edges.OfType<ConsumeEdge>().Any(e => e.Target.NodeId == node.Id),
        _ => true,
    };

    private static ResolvedOption Choose(CatalogCategory category, IReadOnlyList<OptionChoice> global, IReadOnlyList<OptionChoice>? overrides)
    {
        if (overrides?.LastOrDefault(o => o.Category == category.Id) is { } overridden)
        {
            return new ResolvedOption(category.Id, overridden.Option, Provenance.Overridden);
        }

        return global.LastOrDefault(o => o.Category == category.Id) is { } inherited
            ? new ResolvedOption(category.Id, inherited.Option, Provenance.Inherited)
            : new ResolvedOption(category.Id, category.Defaults[DotnetLanguage], Provenance.Default);
    }

    private static List<ResolvedPin> MergePins(IReadOnlyList<PackagePin> global, IReadOnlyList<PackagePin>? overrides)
    {
        var pins = new Dictionary<string, ResolvedPin>(StringComparer.OrdinalIgnoreCase);
        foreach (PackagePin pin in global)
        {
            pins[pin.PackageId] = new ResolvedPin(pin.PackageId, pin.Version, Provenance.Inherited);
        }

        foreach (PackagePin pin in overrides ?? [])
        {
            pins[pin.PackageId] = new ResolvedPin(pin.PackageId, pin.Version, Provenance.Overridden);
        }

        return [.. pins.Values.OrderBy(p => p.PackageId, StringComparer.OrdinalIgnoreCase)];
    }
}
