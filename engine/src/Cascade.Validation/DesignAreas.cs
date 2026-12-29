namespace Cascade.Validation;

/// <summary>
/// Tells which designs a project holds. The web app computes the same in <c>studio/designArea.ts</c>;
/// both are checked against the shared readiness fixtures.
/// </summary>
public static class DesignAreas
{
    /// <summary>
    /// The designs of <paramref name="document"/>, in the order architecture, cloud, pipeline. A design
    /// counts when it has content. A project without any is an architecture nobody has started.
    /// Leaving the cloud or the platform to someone else is not content by itself. Components that no
    /// page shows are not an architecture when each is only named by a service or a pipeline step.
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

        if (delivery.Services.Count > 0 || delivery.Target is not null)
        {
            areas.Add(DesignArea.Cloud);
        }

        if (delivery.Pipeline.Stages.Count > 0 || delivery.Pipeline.Platform is not null || delivery.Pipeline.CustomPlatform is not null)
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
        DesignArea holder = Holder(areas, path);
        return areas.Contains(holder) ? holder : areas[0];
    }

    private static DesignArea Holder(IReadOnlyList<DesignArea> areas, string path)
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
            return path.Contains("/layout/services", StringComparison.Ordinal) ? DesignArea.Cloud
                : path.Contains("/layout/stages", StringComparison.Ordinal) ? DesignArea.Pipeline
                : DesignArea.Architecture;
        }

        return DesignArea.Architecture;
    }

    private static bool HasArchitecture(CascadeDocument document)
    {
        Design design = document.Design;
        if (document.Pages.Any(p => p.Layout.Nodes.Count > 0) || document.Edges.Count > 0 || design.Applications.Count > 0 || design.Technologies.Count > 0
            || design.Patterns.Count > 0 || design.QualityRequirements.Count > 0 || design.Decisions.Count > 0)
        {
            return true;
        }

        var named = new HashSet<string>(
            [.. design.Delivery.Services.SelectMany(s => s.NodeIds), .. design.Delivery.Pipeline.Stages.SelectMany(s => s.Steps).Select(s => s.NodeId).OfType<string>()],
            StringComparer.Ordinal);
        return document.Nodes.Any(n => !named.Contains(n.Id));
    }
}
