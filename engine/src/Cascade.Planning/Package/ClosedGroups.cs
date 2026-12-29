using static System.FormattableString;

namespace Cascade.Planning.Package;

/// <summary>A card that stands for a closed group, or for everything on a closed page.</summary>
/// <param name="Key">Its key among the page's cards; no part of the design has it.</param>
/// <param name="Name">The group's name, or the design's.</param>
/// <param name="Subtitle">How much is inside.</param>
/// <param name="Color">The color it is drawn in.</param>
/// <param name="Style">How its name is drawn, or null for the default.</param>
/// <param name="Box">Where it is drawn.</param>
/// <param name="Parts">The cards inside.</param>
/// <param name="Drawings">The ids of the drawings inside.</param>
internal sealed record ClosedCard(
    PartKey Key,
    string Name,
    string Subtitle,
    ColorToken Color,
    LabelStyle? Style,
    CardBox Box,
    IReadOnlySet<PartKey> Parts,
    IReadOnlySet<string> Drawings);

/// <summary>
/// The page as the canvas shows it while groups on it are closed: one card in place of what is inside,
/// with the lines from outside joined to it (<c>folding.ts</c> has the same rules). Only images of a
/// page are drawn this way. A plan always shows everything, so it draws the page from <see cref="Open"/>.
/// </summary>
internal static class ClosedGroups
{
    /// <summary>The page with every group open. An arrow attached to a group that was closed ends at its frame.</summary>
    public static Page Open(Page page)
    {
        if (page.Layout.Collapsed is null && page.Layout.Groups.All(g => g.Collapsed is null))
        {
            return page;
        }

        Page open = page with { Layout = page.Layout with { Collapsed = null, Groups = [.. page.Layout.Groups.Select(g => g with { Collapsed = null })] } };
        var closed = new HashSet<string>(page.Layout.Groups.Where(g => g.Collapsed == true).Select(g => g.GroupId), StringComparer.Ordinal);
        Dictionary<PartKey, CardBox> boxes = PageContent.Boxes(page);
        return open with { Annotations = [.. page.Annotations.Select(a => WasClosed(a.Start) || WasClosed(a.End) ? a with { Points = ArrowRoute.Between(a.Points ?? [], Target(open, boxes, a.Start), Target(open, boxes, a.End)) } : a)] };

        bool WasClosed(ArrowEnd? end) => end is { Kind: ArrowTargetKind.Group } && closed.Contains(end.Id);
    }

    // What an end is attached to, where the page draws it.
    private static ArrowRoute.Target? Target(Page page, IReadOnlyDictionary<PartKey, CardBox> boxes, ArrowEnd? end)
    {
        if (end is null)
        {
            return null;
        }

        if (KeyOf(end) is { } key)
        {
            return boxes.TryGetValue(key, out CardBox box) ? new ArrowRoute.Target(box, Pointed: false) : null;
        }

        if (end.Kind == ArrowTargetKind.Group)
        {
            return page.Layout.Groups.FirstOrDefault(g => g.GroupId == end.Id) is { } bounds ? new ArrowRoute.Target(Frame(bounds), Pointed: false) : null;
        }

        return page.Annotations.FirstOrDefault(a => a.Id == end.Id) is { Width: { } width, Height: { } height } shape
            ? new ArrowRoute.Target(new CardBox(shape.X ?? 0, shape.Y ?? 0, width, height), shape.Shape is AnnotationShape.Ellipse or AnnotationShape.Diamond)
            : null;
    }

    private static CardBox Frame(GroupBounds bounds) => CardBox.Of(bounds.X, bounds.Y, null, null, null) with
    {
        Width = Math.Clamp(bounds.Width, 1, CardBox.MaxCoordinate),
        Height = Math.Clamp(bounds.Height, 1, CardBox.MaxCoordinate),
    };

    /// <summary>The closed cards of the page, given the boxes of the cards on it.</summary>
    public static List<ClosedCard> On(CascadeDocument document, Page page, IReadOnlyDictionary<PartKey, CardBox> boxes)
    {
        if (page.Layout.Collapsed == true)
        {
            return boxes.Count + page.Annotations.Count == 0 ? [] : [WholePage(document, page, boxes)];
        }

        var cards = new List<ClosedCard>();
        foreach (GroupBounds bounds in page.Layout.Groups.Where(g => g.Collapsed == true))
        {
            Group? group = document.Groups.FirstOrDefault(g => g.Id == bounds.GroupId);
            var parts = new HashSet<PartKey>(document.Nodes.Where(n => n.GroupId == bounds.GroupId).Select(PartKey.Of)
                .Concat(document.Design.Delivery.Services.Where(s => s.GroupId == bounds.GroupId).Select(PartKey.Of))
                .Concat(document.Design.Delivery.Pipeline.Stages.Where(s => s.GroupId == bounds.GroupId).Select(PartKey.Of))
                .Where(boxes.ContainsKey));
            Annotation[] grouped = [.. page.Annotations.Where(a => a.GroupId == bounds.GroupId)];
            var ids = new HashSet<string>(grouped.Select(a => a.Id), StringComparer.Ordinal);

            // An arrow of the group that leads out of it stays in view, from the card.
            Annotation[] drawings = [.. grouped.Where(a => IsInside(a.Start) && IsInside(a.End))];
            if (group is null || parts.Count + drawings.Length == 0)
            {
                continue;
            }

            CardBox frame = Frame(bounds);
            cards.Add(new ClosedCard(
                new PartKey(PageParts.None, group.Id),
                group.Name,
                Inside(parts.Count, drawings),
                ColorOf(group.Style?.Fill),
                group.Style is { } style ? new LabelStyle { FontSize = style.FontSize, FontFamily = style.FontFamily, Bold = style.Bold, Italic = style.Italic } : null,
                Centered(frame.X, frame.Y, frame.Right, frame.Bottom),
                parts,
                new HashSet<string>(drawings.Select(a => a.Id), StringComparer.Ordinal)));

            bool IsInside(ArrowEnd? end) => end is null || (KeyOf(end) is { } key ? parts.Contains(key) : end.Kind == ArrowTargetKind.Shape && ids.Contains(end.Id));
        }

        return cards;
    }

    /// <summary>The page without what is inside the closed cards; an arrow attached to something inside ends at the card.</summary>
    public static Page Fold(Page page, List<ClosedCard> closed, IReadOnlyDictionary<PartKey, CardBox> boxes)
    {
        var groups = new HashSet<string>(closed.Select(c => c.Key.Id), StringComparer.Ordinal);
        bool whole = page.Layout.Collapsed == true;
        return page with
        {
            Layout = page.Layout with { Groups = whole ? [] : [.. page.Layout.Groups.Where(g => !groups.Contains(g.GroupId))] },
            Annotations = [.. page.Annotations.Where(a => !closed.Any(c => c.Drawings.Contains(a.Id))).Select(Reattached).OfType<Annotation>()],
        };

        // Null when both ends are inside the same card.
        Annotation? Reattached(Annotation arrow)
        {
            ClosedCard? start = Holder(arrow.Start);
            ClosedCard? end = Holder(arrow.End);
            if (start is null && end is null)
            {
                return arrow;
            }

            return start == end
                ? null
                : arrow with { Points = ArrowRoute.Between(arrow.Points ?? [], At(arrow.Start, start), At(arrow.End, end)) };
        }

        ClosedCard? Holder(ArrowEnd? end) => end is null ? null : closed.FirstOrDefault(c => KeyOf(end) is { } key
            ? c.Parts.Contains(key)
            : end.Kind == ArrowTargetKind.Group ? c.Key.Id == end.Id : c.Drawings.Contains(end.Id));

        ArrowRoute.Target? At(ArrowEnd? end, ClosedCard? holder) => holder is null ? Target(page, boxes, end) : new ArrowRoute.Target(holder.Box, Pointed: false);
    }

    /// <summary>
    /// The lines of the design as the closed cards leave them: lines inside a card go, and lines from
    /// outside end at it. Several between the same two cards become one that says how many they are.
    /// </summary>
    public static IEnumerable<PageLine> Fold(IEnumerable<PageLine> lines, List<ClosedCard> closed)
    {
        var holder = new Dictionary<PartKey, PartKey>();
        foreach (ClosedCard card in closed)
        {
            foreach (PartKey part in card.Parts)
            {
                holder[part] = card.Key;
            }
        }

        var bundles = new Dictionary<(PartKey From, PartKey To), List<PageLine>>();
        var result = new List<List<PageLine>>();
        foreach (PageLine line in lines)
        {
            PartKey from = holder.GetValueOrDefault(line.From, line.From);
            PartKey to = holder.GetValueOrDefault(line.To, line.To);
            if (from == line.From && to == line.To)
            {
                result.Add([line]);
            }
            else if (from != to)
            {
                PageLine moved = line with { From = from, To = to };
                if (bundles.TryGetValue((from, to), out List<PageLine>? bundle))
                {
                    bundle.Add(moved);
                }
                else
                {
                    bundles.Add((from, to), bundle = [moved]);
                    result.Add(bundle);
                }
            }
        }

        return result.Select(Joined);
    }

    private static PageLine Joined(List<PageLine> lines) => lines.Count == 1
        ? lines[0]
        : lines[0] with
        {
            Label = lines.All(l => l.Label is null) ? null : Invariant($"{lines.Count} connections"),
            Style = lines.All(l => l.Style == lines[0].Style) ? lines[0].Style : PageLineStyle.Plain,
        };

    private static ClosedCard WholePage(CascadeDocument document, Page page, IReadOnlyDictionary<PartKey, CardBox> boxes)
    {
        var corners = new List<(int X, int Y, int Right, int Bottom)>();
        corners.AddRange(boxes.Values.Select(b => (b.X, b.Y, b.Right, b.Bottom)));
        corners.AddRange(page.Annotations.Select(ArchitectureSvg.Extent));
        corners.AddRange(page.Layout.Groups.Select(g => (g.X, g.Y, g.X + g.Width, g.Y + g.Height)));
        return new ClosedCard(
            new PartKey(PageParts.None, string.Empty),
            document.Pages.Count == 1 ? document.Name : page.Name,
            Inside(boxes.Count, page.Annotations),
            ColorToken.Slate,
            null,
            Centered(corners.Min(c => c.X), corners.Min(c => c.Y), corners.Max(c => c.Right), corners.Max(c => c.Bottom)),
            new HashSet<PartKey>(boxes.Keys),
            new HashSet<string>(page.Annotations.Select(a => a.Id), StringComparer.Ordinal));
    }

    private static PartKey? KeyOf(ArrowEnd end) => end.Kind switch
    {
        ArrowTargetKind.Component => new PartKey(PageParts.Components, end.Id),
        ArrowTargetKind.Service => new PartKey(PageParts.Services, end.Id),
        ArrowTargetKind.Stage => new PartKey(PageParts.Stages, end.Id),
        _ => null,
    };

    // Cards and boxes are parts of what was designed; text, notes and lines count only when there is nothing else.
    private static string Inside(int cards, IReadOnlyList<Annotation> drawings)
    {
        int parts = cards + drawings.Count(PageContent.IsBox);
        return parts > 0 ? Invariant($"{parts} {(parts == 1 ? "part" : "parts")}") : Invariant($"{drawings.Count} {(drawings.Count == 1 ? "drawing" : "drawings")}");
    }

    private static ColorToken ColorOf(FillColor? fill) => fill is { } color && Enum.TryParse(color.ToString(), out ColorToken token) ? token : ColorToken.Slate;

    // A standard card in the middle, on the canvas's 10 px grid. Twice the distance is used, so that odd sizes need no fractions.
    private static CardBox Centered(int x, int y, int right, int bottom)
    {
        return new CardBox(OnGrid(x + right - CardBox.StandardWidth), OnGrid(y + bottom - CardBox.StandardHeight), CardBox.StandardWidth, CardBox.StandardHeight);

        static int OnGrid(int doubled) => (int)Math.Floor((doubled + 10) / 20.0) * 10;
    }
}
