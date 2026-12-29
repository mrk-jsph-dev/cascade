namespace Cascade.Planning.Package;

/// <summary>
/// Narrows a project to the one design a plan is about. The result is a project of its own: it holds
/// that design and the components it refers to, and nothing that points outside of it.
/// </summary>
internal static class PlanScope
{
    // Space between generated positions: a card and the gap to the next one.
    private const int ColumnWidth = 280;
    private const int RowHeight = 160;
    private const int Columns = 4;

    /// <summary>
    /// The design a plan of <paramref name="document"/> covers when <paramref name="requested"/> is asked
    /// for, or null for the whole project. A project that holds only a cloud or only a pipeline has no
    /// other plan than that one, and an architecture on its own is the whole project.
    /// </summary>
    public static DesignArea? Resolve(CascadeDocument document, DesignArea? requested)
    {
        if (DesignAreas.Of(document) is not [var only])
        {
            return requested;
        }

        return requested is { } area && area != only ? area : only == DesignArea.Architecture ? null : only;
    }

    /// <summary><paramref name="document"/> with only the design <paramref name="area"/>; unchanged when it is null.</summary>
    public static CascadeDocument Narrow(CascadeDocument document, DesignArea? area) => area switch
    {
        null => document,
        DesignArea.Architecture => Architecture(document),
        DesignArea.Cloud => Cloud(document),
        DesignArea.Pipeline => Pipeline(document),
        _ => throw new ArgumentOutOfRangeException(nameof(area)),
    };

    private static CascadeDocument Architecture(CascadeDocument document)
    {
        Delivery delivery = document.Design.Delivery;
        var removed = new HashSet<string>(
            [.. delivery.Services.Select(s => s.Id), .. delivery.Connections.Select(c => c.Id), .. delivery.Environments.Select(e => e.Id), .. delivery.Pipeline.Stages.Select(s => s.Id)],
            StringComparer.Ordinal);
        return Finish(document with
        {
            Design = document.Design with
            {
                Decisions = [.. document.Design.Decisions.Select(d => d with { RelatedIds = [.. d.RelatedIds.Where(id => !removed.Contains(id))] })],
                Delivery = NoDelivery,
            },
        }, Pages(document, PageParts.Components, "Architecture", layout => layout));
    }

    private static CascadeDocument Cloud(CascadeDocument document)
    {
        Delivery delivery = document.Design.Delivery;
        return Standalone(
            document,
            delivery with { Pipeline = NoPipeline },
            [.. delivery.Services.SelectMany(s => s.NodeIds)],
            PageParts.Services,
            "Cloud",
            layout => layout with
            {
                Services = [.. delivery.Services.Select((s, i) => new ServicePosition { ServiceId = s.Id, X = i % Columns * ColumnWidth, Y = i / Columns * RowHeight })],
            });
    }

    private static CascadeDocument Pipeline(CascadeDocument document)
    {
        Delivery delivery = document.Design.Delivery;
        IReadOnlyList<PipelineStage> stages = delivery.Pipeline.Stages;
        return Standalone(
            document,
            NoDelivery with { Environments = delivery.Environments, Pipeline = delivery.Pipeline },
            [.. stages.SelectMany(s => s.Steps).Select(s => s.NodeId).OfType<string>()],
            PageParts.Stages,
            "Pipeline",
            layout => layout with { Stages = StagesInOrder(stages) });
    }

    // Everything of an architecture is left out except the components themselves. Constraints and
    // assumptions hold for the whole system, so every plan carries them.
    private static CascadeDocument Standalone(CascadeDocument document, Delivery delivery, HashSet<string> nodeIds, PageParts kind, string pageName, Func<Layout, Layout> placed)
    {
        return Finish(document with
        {
            Style = null,
            Nodes = [.. document.Nodes.Where(n => nodeIds.Contains(n.Id)).Select(WithoutBehavior)],
            Edges = [],
            Contracts = [],
            Simulation = null,
            Implementation = document.Implementation with { Overrides = [], Deployment = document.Implementation.Deployment with { Mapping = [] } },
            Design = new Design
            {
                System = new SystemDesign { StyleDecision = Undecided, Summary = string.Empty },
                Components = [],
                Applications = [],
                Technologies = [],
                Patterns = [],
                QualityRequirements = [],
                Decisions = [],
                Constraints = document.Design.Constraints,
                Assumptions = document.Design.Assumptions,
                Delivery = delivery,
            },
        }, Pages(document, kind, pageName, placed));
    }

    // The pages of one design: those that hold its parts, without the parts of the others, and those
    // that hold only drawings, because notes there are about the whole project. A design that is on no
    // page gets one.
    private static Page[] Pages(CascadeDocument document, PageParts kind, string pageName, Func<Layout, Layout> placed)
    {
        Page[] pages = [.. document.Pages.Where(p => PageContent.Of(p) is var holds && (holds == PageParts.None || holds.HasFlag(kind))).Select(Only)];
        if (pages.Any(p => PageContent.Of(p) != PageParts.None) || (kind == PageParts.Components && pages.Length > 0))
        {
            return pages;
        }

        string id = "design";
        while (pages.Any(p => p.Id == id))
        {
            id += "-1";
        }

        var empty = new Layout { Nodes = [], Groups = [], Viewport = new Viewport { X = 0, Y = 0, Zoom = 1 } };
        return [new Page { Id = id, Name = pageName, Annotations = [], Layout = placed(empty) }, .. pages];

        // An arrow end attached to a part that is left out stays where it is, attached to nothing.
        Page Only(Page page) => page with
        {
            Layout = page.Layout with
            {
                Nodes = kind == PageParts.Components ? page.Layout.Nodes : [],
                Services = kind == PageParts.Services ? page.Layout.Services : null,
                Stages = kind == PageParts.Stages ? page.Layout.Stages : null,
            },
            Annotations = [.. page.Annotations.Select(a => Stays(a.Start) && Stays(a.End) ? a : a with { Start = Stays(a.Start) ? a.Start : null, End = Stays(a.End) ? a.End : null })],
        };

        bool Stays(ArrowEnd? end) => end is null || end.Kind switch
        {
            ArrowTargetKind.Component => kind == PageParts.Components,
            ArrowTargetKind.Service => kind == PageParts.Services,
            ArrowTargetKind.Stage => kind == PageParts.Stages,
            _ => true,
        };
    }

    // Operations name connections and contracts, which only the architecture has.
    private static Node WithoutBehavior(Node node) => node switch
    {
        ServiceNode service => service with { Spec = service.Spec with { Operations = [] } },
        WorkerNode worker => worker with { Spec = worker.Spec with { Operations = [] } },
        TrafficSourceNode source => source with { Spec = source.Spec with { OperationId = null } },
        _ => node,
    };

    // Keeps the boundaries something still uses, and links only to pages that are still there.
    private static CascadeDocument Finish(CascadeDocument document, IReadOnlyList<Page> pages)
    {
        Delivery delivery = document.Design.Delivery;
        bool components = document.Design.Delivery.Services.Count == 0 && document.Design.Delivery.Pipeline.Stages.Count == 0;
        var used = new HashSet<string>(
            [
                .. pages.SelectMany(p => p.Layout.Groups.Select(g => g.GroupId)),
                .. pages.SelectMany(p => p.Annotations.Select(a => a.GroupId)).OfType<string>(),
                .. delivery.Services.Select(s => s.GroupId).OfType<string>(),
                .. delivery.Pipeline.Stages.Select(s => s.GroupId).OfType<string>(),
                .. components ? document.Nodes.Select(n => n.GroupId).OfType<string>() : [],
            ],
            StringComparer.Ordinal);
        var pageIds = new HashSet<string>(pages.Select(p => p.Id), StringComparer.Ordinal);
        return document with
        {
            Pages = pages,
            Nodes = components ? document.Nodes : [.. document.Nodes.Select(n => n.GroupId is { } id && !used.Contains(id) ? n with { GroupId = null } : n)],
            Groups = [.. document.Groups.Where(g => used.Contains(g.Id)).Select(g => g.LinkPageId is { } link && !pageIds.Contains(link) ? g with { LinkPageId = null } : g)],
        };
    }

    // A stage goes one column after the last stage it waits for. The number of rounds is bounded, so
    // stages that wait for each other still get a place.
    private static List<StagePosition> StagesInOrder(IReadOnlyList<PipelineStage> stages)
    {
        var column = stages.ToDictionary(s => s.Id, _ => 0, StringComparer.Ordinal);
        for (int round = 0; round < stages.Count; round++)
        {
            foreach (PipelineStage stage in stages)
            {
                column[stage.Id] = Math.Min(stages.Count - 1, stage.DependsOn.Where(column.ContainsKey).Select(id => column[id] + 1).DefaultIfEmpty(0).Max());
            }
        }

        var rows = new Dictionary<int, int>();
        var positions = new List<StagePosition>();
        foreach (PipelineStage stage in stages)
        {
            int at = column[stage.Id];
            int row = rows.GetValueOrDefault(at);
            rows[at] = row + 1;
            positions.Add(new StagePosition { StageId = stage.Id, X = at * ColumnWidth, Y = row * RowHeight });
        }

        return positions;
    }

    private static Decision Undecided => new() { Status = DecisionStatus.Unresolved };

    private static PipelineDesign NoPipeline => new() { PlatformDecision = Undecided, Stages = [] };

    private static Delivery NoDelivery => new() { TargetDecision = Undecided, Environments = [], Services = [], Connections = [], Pipeline = NoPipeline };
}
