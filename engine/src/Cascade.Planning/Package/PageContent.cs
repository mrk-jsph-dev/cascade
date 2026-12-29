using Cascade.Planning.Labels;

namespace Cascade.Planning.Package;

/// <summary>What a page holds and where its cards are. Any page can hold every kind of part.</summary>
internal static class PageContent
{
    // Space between a page's cards and the row of parts that are placed on no page.
    private const int Gap = 40;

    public static PageParts Of(Page page) =>
        (page.Layout.Nodes.Count > 0 ? PageParts.Components : PageParts.None)
        | (page.Layout.Services is { Count: > 0 } ? PageParts.Services : PageParts.None)
        | (page.Layout.Stages is { Count: > 0 } ? PageParts.Stages : PageParts.None);

    /// <summary>Whether a drawing is a box the user chose to list in the plan without saying what it is.</summary>
    public static bool IsUndecided(Annotation annotation) => IsBox(annotation) && annotation.IncludeInPlan == true;

    /// <summary>The page without the boxes the user chose to leave out of the plan, and without the arrows attached to them. Every group is open.</summary>
    public static Page ForPlan(Page page)
    {
        page = ClosedGroups.Open(page);
        var left = new HashSet<string>(page.Annotations.Where(a => IsBox(a) && a.IncludeInPlan == false).Select(a => a.Id), StringComparer.Ordinal);
        return left.Count == 0 ? page : page with { Annotations = [.. page.Annotations.Where(a => !left.Contains(a.Id) && !Attached(a.Start) && !Attached(a.End))] };

        bool Attached(ArrowEnd? end) => end is { Kind: ArrowTargetKind.Shape } && left.Contains(end.Id);
    }

    /// <summary>A box's text on one line.</summary>
    public static string Words(Annotation box) => string.Join(' ', box.Text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    /// <summary>
    /// The name of what an end of an arrow is attached to, as the designer wrote it. Null for a loose
    /// end, a box without a text and a box left out of the plan.
    /// </summary>
    public static string? NameOf(CascadeDocument document, Page page, ArrowEnd? end) => end?.Kind switch
    {
        ArrowTargetKind.Component => document.Nodes.FirstOrDefault(n => n.Id == end.Id)?.Name,
        ArrowTargetKind.Service => document.Design.Delivery.Services.FirstOrDefault(s => s.Id == end.Id) is { } service ? CloudDesign.Name(document, service) : null,
        ArrowTargetKind.Stage => document.Design.Delivery.Pipeline.Stages.FirstOrDefault(s => s.Id == end.Id)?.Name,
        ArrowTargetKind.Group => document.Groups.FirstOrDefault(g => g.Id == end.Id)?.Name,
        ArrowTargetKind.Shape => page.Annotations.FirstOrDefault(a => a.Id == end.Id && a.IncludeInPlan != false) is { } other && Words(other) is { Length: > 0 } text ? text : null,
        _ => null,
    };

    /// <summary>Whether a drawing can stand for a part of the system.</summary>
    public static bool IsBox(Annotation annotation) => annotation.Shape is AnnotationShape.Rectangle or AnnotationShape.Ellipse or AnnotationShape.Diamond;

    /// <summary>The kinds with at least one part of the document that is placed on no page.</summary>
    public static PageParts Unplaced(CascadeDocument document)
    {
        return (Missing(document.Nodes.Select(n => n.Id), p => p.Layout.Nodes.Select(n => n.NodeId)) ? PageParts.Components : PageParts.None)
            | (Missing(document.Design.Delivery.Services.Select(s => s.Id), p => (p.Layout.Services ?? []).Select(s => s.ServiceId)) ? PageParts.Services : PageParts.None)
            | (Missing(document.Design.Delivery.Pipeline.Stages.Select(s => s.Id), p => (p.Layout.Stages ?? []).Select(s => s.StageId)) ? PageParts.Stages : PageParts.None);

        bool Missing(IEnumerable<string> ids, Func<Page, IEnumerable<string>> placed)
        {
            var anywhere = new HashSet<string>(document.Pages.SelectMany(placed), StringComparer.Ordinal);
            return ids.Any(id => !anywhere.Contains(id));
        }
    }

    /// <summary>The boxes of the parts the page places, whether or not the design still has them.</summary>
    public static Dictionary<PartKey, CardBox> Boxes(Page page)
    {
        var boxes = new Dictionary<PartKey, CardBox>();
        foreach ((PartKey key, CardBox box) in page.Layout.Nodes.Select(p => (new PartKey(PageParts.Components, p.NodeId), CardBox.Of(p.X, p.Y, p.Width, p.Height, p.Layer)))
            .Concat((page.Layout.Services ?? []).Select(p => (new PartKey(PageParts.Services, p.ServiceId), CardBox.Of(p.X, p.Y, p.Width, p.Height, p.Layer))))
            .Concat((page.Layout.Stages ?? []).Select(p => (new PartKey(PageParts.Stages, p.StageId), CardBox.Of(p.X, p.Y, p.Width, p.Height, p.Layer)))))
        {
            boxes.TryAdd(key, box);
        }

        return boxes;
    }

    /// <summary>
    /// The boxes of the parts on this page. Parts of the <paramref name="unplaced"/> kinds that
    /// are on no page go in a row below the rest, in document order. The first position recorded for a
    /// part wins.
    /// </summary>
    public static Dictionary<PartKey, CardBox> Boxes(CascadeDocument document, Page page, PageParts unplaced)
    {
        var boxes = new Dictionary<PartKey, CardBox>();
        var waiting = new List<PartKey>();
        Collect(
            PageParts.Components,
            document.Nodes.Select(n => n.Id),
            page.Layout.Nodes.Select(p => (p.NodeId, CardBox.Of(p.X, p.Y, p.Width, p.Height, p.Layer))),
            p => p.Layout.Nodes.Select(n => n.NodeId));
        Collect(
            PageParts.Services,
            document.Design.Delivery.Services.Select(s => s.Id),
            (page.Layout.Services ?? []).Select(p => (p.ServiceId, CardBox.Of(p.X, p.Y, p.Width, p.Height, p.Layer))),
            p => (p.Layout.Services ?? []).Select(s => s.ServiceId));
        Collect(
            PageParts.Stages,
            document.Design.Delivery.Pipeline.Stages.Select(s => s.Id),
            (page.Layout.Stages ?? []).Select(p => (p.StageId, CardBox.Of(p.X, p.Y, p.Width, p.Height, p.Layer))),
            p => (p.Layout.Stages ?? []).Select(s => s.StageId));

        int x = boxes.Count == 0 ? 0 : boxes.Values.Min(b => b.X);
        int y = boxes.Count == 0 ? 0 : boxes.Values.Max(b => b.Bottom) + (2 * Gap);
        foreach (PartKey part in waiting)
        {
            if (boxes.TryAdd(part, new CardBox(x, y, CardBox.StandardWidth, CardBox.StandardHeight)))
            {
                x += CardBox.StandardWidth + Gap;
            }
        }

        return boxes;

        void Collect(PageParts kind, IEnumerable<string> ids, IEnumerable<(string Id, CardBox Box)> placed, Func<Page, IEnumerable<string>> onPage)
        {
            var here = new Dictionary<string, CardBox>(StringComparer.Ordinal);
            foreach ((string id, CardBox box) in placed)
            {
                here.TryAdd(id, box);
            }

            var anywhere = new HashSet<string>(document.Pages.SelectMany(onPage), StringComparer.Ordinal);
            foreach (string id in ids)
            {
                if (here.TryGetValue(id, out CardBox box))
                {
                    boxes.TryAdd(new PartKey(kind, id), box);
                }
                else if (unplaced.HasFlag(kind) && !anywhere.Contains(id))
                {
                    waiting.Add(new PartKey(kind, id));
                }
            }
        }
    }
}
