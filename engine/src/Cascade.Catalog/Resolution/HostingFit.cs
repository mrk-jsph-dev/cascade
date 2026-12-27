using Cascade.Catalog.Data;
using Cascade.Model;

namespace Cascade.Catalog.Resolution;

/// <summary>
/// Finds hosting and technology choices that belong to another cloud than the deployment target, and
/// messaging clients that do not work with the service that hosts their broker.
/// </summary>
public static class HostingFit
{
    /// <summary>Every misfit, by component and then by choice, in document order.</summary>
    /// <param name="document">The design to check.</param>
    /// <param name="catalog">The catalog its choices come from.</param>
    /// <param name="nameOf">How a message names a component; its display name when null.</param>
    public static IReadOnlyList<TechnologyMisfit> Misfits(CascadeDocument document, CatalogSet catalog, Func<Node, string>? nameOf = null)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(catalog);
        if (document.Design.Delivery.Target is not { } chosen || catalog.Providers.FindTarget(TargetId(chosen)) is not { } target)
        {
            return [];
        }

        IReadOnlyList<HostingResource> hosting = HostingResource.Of(document.Design.Delivery);
        var misfits = new List<TechnologyMisfit>();
        for (int n = 0; n < document.Nodes.Count; n++)
        {
            Node node = document.Nodes[n];
            string name = nameOf?.Invoke(node) ?? node.Name;
            for (int t = 0; t < document.Design.Technologies.Count; t++)
            {
                TechnologySelection selection = document.Design.Technologies[t];
                if (selection.Scope.Level != ScopeLevel.Component || selection.Scope.TargetId != node.Id || selection.Choice is not { } choice)
                {
                    continue;
                }

                if (OtherCloud(selection.Capability, choice, target, catalog) is { } other)
                {
                    misfits.Add(new(n, t, null, $"{name} uses {other.Label}, which is for {other.Cloud}, but the deployment target is {target.Label}."));
                }
                else if (catalog.Dependencies.FindOption(choice) is { Category: "messaging" } client && OtherBroker(document, node, client, target) is { } broker)
                {
                    misfits.Add(new(n, t, null, $"{client.Label} does not work with {broker.Service}, which hosts {nameOf?.Invoke(broker.Node) ?? broker.Node.Name}. {name} uses that client."));
                }
            }

            foreach (HostingResource resource in hosting)
            {
                if (resource.NodeId != node.Id || resource.MappingId is not { } id || target.Mappings.Any(m => m.MappingId == id) || target.Services?.Any(s => s.Id == id) == true)
                {
                    continue;
                }

                if (catalog.Providers.Targets.FirstOrDefault(p => p.Mappings.Any(m => m.MappingId == id) || p.Services?.Any(s => s.Id == id) == true) is { } owner)
                {
                    string label = owner.Mappings.FirstOrDefault(m => m.MappingId == id)?.Label ?? catalog.Providers.FindService(id)!.Label;
                    misfits.Add(new(n, null, resource.ServiceIndex, $"{name} is hosted on {label}, which is for {owner.Label}, but the deployment target is {target.Label}."));
                }
            }
        }

        return misfits;
    }

    /// <summary>The provider catalog's key of a delivery target.</summary>
    public static string TargetId(DeliveryTarget target) => target switch
    {
        DeliveryTarget.Azure => "azure",
        DeliveryTarget.Aws => "aws",
        DeliveryTarget.Gcp => "gcp",
        _ => throw new ArgumentOutOfRangeException(nameof(target)),
    };

    // Local development next to a cloud target is normal, so the local target is never a misfit.
    private static (string Label, string Cloud)? OtherCloud(CapabilityGroup capability, string choice, DeploymentTargetEntry target, CatalogSet catalog)
    {
        if (capability == CapabilityGroup.Hosting && catalog.Providers.FindTarget(choice) is { } hosting)
        {
            return hosting.Id == target.Id || hosting.Id == "local" ? null : ($"{hosting.Label} hosting", hosting.Label);
        }

        return catalog.Dependencies.FindComponentChoice(choice) is ({ }, { Cloud: { } cloud } entry) && cloud != target.Id
            ? (entry.Label, catalog.Providers.FindTarget(cloud)!.Label)
            : null;
    }

    private static (Node Node, string Service)? OtherBroker(CascadeDocument document, Node node, CatalogOption client, DeploymentTargetEntry target)
    {
        IEnumerable<string> connected = document.Edges.OfType<PublishEdge>().Where(e => e.Source.NodeId == node.Id).Select(e => e.Target.NodeId)
            .Concat(document.Edges.OfType<ConsumeEdge>().Where(e => e.Target.NodeId == node.Id).Select(e => e.Source.NodeId));
        foreach (string id in connected)
        {
            if (HostingResource.Of(document.Design.Delivery).FirstOrDefault(r => r.NodeId == id)?.MappingId is { } mappingId
                && (target.Find("broker", mappingId)?.Label ?? target.Services?.FirstOrDefault(s => s.Id == mappingId && s.Runs?.Contains("broker") == true)?.Label) is { } label
                && (client.Brokers?.Contains(mappingId, StringComparer.Ordinal) == false || target.Find("broker", mappingId)?.Clients?.Contains(client.Id, StringComparer.Ordinal) == false)
                && document.Nodes.FirstOrDefault(n => n.Id == id) is { } broker)
            {
                return (broker, label);
            }
        }

        return null;
    }
}
