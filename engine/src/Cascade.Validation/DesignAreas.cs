using System.Globalization;

namespace Cascade.Validation;

/// <summary>
/// Tells which designs a project holds. The web app computes the same in <c>studio/designArea.ts</c>;
/// both are checked against the shared readiness fixtures.
/// </summary>
public static class DesignAreas
{
    /// <summary>
    /// The designs of <paramref name="document"/>, in the order architecture, cloud, pipeline. A design
    /// counts when it has content or a page. A project with neither is an architecture nobody has started.
    /// Leaving the cloud or the platform to someone else is not content by itself.
    /// Components alone are not an architecture when each is only named by a service or a pipeline step.
    /// </summary>
    public static IReadOnlyList<DesignArea> Of(CascadeDocument document)
    {
        ArgumentNullException.ThrowIfNull(document);
        Delivery delivery = document.Design.Delivery;
        var areas = new List<DesignArea>();
        if (HasArchitecture(document))
        {
            areas.Add(DesignArea.Architecture);
        }

        if (delivery.Services.Count > 0 || delivery.Target is not null || HasPage(document, PageKind.Cloud))
        {
            areas.Add(DesignArea.Cloud);
        }

        if (delivery.Pipeline.Stages.Count > 0 || delivery.Pipeline.Platform is not null || delivery.Pipeline.CustomPlatform is not null || HasPage(document, PageKind.Pipeline))
        {
            areas.Add(DesignArea.Pipeline);
        }

        return areas.Count > 0 ? areas : [DesignArea.Architecture];
    }

    /// <summary>
    /// The design that holds the value at <paramref name="path"/>, a JSON Pointer into <paramref name="document"/>.
    /// Cloud and pipeline share the environments; they count as the pipeline's only when there is no cloud design.
    /// </summary>
    internal static DesignArea OfPath(CascadeDocument document, string path)
    {
        IReadOnlyList<DesignArea> areas = Of(document);
        DesignArea holder = Holder(document, areas, path);
        return areas.Contains(holder) ? holder : areas[0];
    }

    private static DesignArea Holder(CascadeDocument document, IReadOnlyList<DesignArea> areas, string path)
    {
        if (path.StartsWith("/design/delivery/environments", StringComparison.Ordinal))
        {
            return areas.Contains(DesignArea.Pipeline) && !areas.Contains(DesignArea.Cloud) ? DesignArea.Pipeline : DesignArea.Cloud;
        }

        if (path.StartsWith("/design/delivery/pipeline", StringComparison.Ordinal))
        {
            return DesignArea.Pipeline;
        }

        if (path.StartsWith("/design/delivery", StringComparison.Ordinal))
        {
            return DesignArea.Cloud;
        }

        if (path.StartsWith("/pages/", StringComparison.Ordinal))
        {
            string index = path["/pages/".Length..].Split('/')[0];
            return int.TryParse(index, NumberStyles.None, CultureInfo.InvariantCulture, out int i) && i < document.Pages.Count
                ? document.Pages[i].Kind switch { PageKind.Cloud => DesignArea.Cloud, PageKind.Pipeline => DesignArea.Pipeline, _ => DesignArea.Architecture }
                : DesignArea.Architecture;
        }

        return DesignArea.Architecture;
    }

    private static bool HasArchitecture(CascadeDocument document)
    {
        Design design = document.Design;
        if (HasPage(document, PageKind.Architecture) || document.Edges.Count > 0 || design.Applications.Count > 0 || design.Technologies.Count > 0
            || design.Patterns.Count > 0 || design.QualityRequirements.Count > 0 || design.Decisions.Count > 0)
        {
            return true;
        }

        var named = new HashSet<string>(
            [.. design.Delivery.Services.SelectMany(s => s.NodeIds), .. design.Delivery.Pipeline.Stages.SelectMany(s => s.Steps).Select(s => s.NodeId).OfType<string>()],
            StringComparer.Ordinal);
        return document.Nodes.Any(n => !named.Contains(n.Id));
    }

    private static bool HasPage(CascadeDocument document, PageKind kind) => document.Pages.Any(p => p.Kind == kind);
}
