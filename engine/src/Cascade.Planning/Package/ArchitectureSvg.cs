using System.Text;
using Cascade.Catalog;
using Cascade.Planning.Labels;
using static System.FormattableString;

namespace Cascade.Planning.Package;

/// <summary>
/// Draws one page as a static SVG that looks like the canvas: the same cards, icons, lines, labels,
/// group frames and annotations at the same positions. Numbers are written with the invariant culture
/// and at most two decimals, so the output is the same on every host.
/// The drawing has no scripts, links, external references or embedded content.
/// </summary>
internal static class ArchitectureSvg
{
    private const int Padding = 40;

    // Inside a card: an icon tile 13 px from the edge, then the text, up to 13 px from the other edge.
    // A narrow card has a smaller tile, to leave room for its name.
    private const int TileInset = 13;
    private const int NarrowCard = 200;
    private const int TwoLineCard = 64;
    private const int MaxArrowLabelWidth = 222;

    // The canvas's colors, as its design tokens name them.
    private const string Background = "#fafbf9";
    private const string Ink = "#202923";
    private const string MutedInk = "#51645a";
    private const string Line = "#7b8b81";
    private const string LabelBorder = "#738479";

    // Displayed width cap; the viewBox keeps the full drawing, so a far-flung layout scales down.
    private const int MaxDisplayWidth = 1600;

    private const int MaxCoordinate = CardBox.MaxCoordinate;

    // The drawing order of items without a layer of their own, as on the canvas: shapes and notes
    // lie behind the cards, arrows and pen strokes over them. Connections are drawn between the
    // items below 0 and the rest.
    private const int ShapeLayer = -1;
    private const int StrokeLayer = 1;

    // Stroke and fill per named color, matching the app's palette; a component without a color uses
    // its kind's default.
    private static (string Stroke, string Fill) Palette(ColorToken color) => color switch
    {
        ColorToken.Slate => ("#56635b", "#f2f4f2"),
        ColorToken.Green => ("#1f5137", "#f4f7f4"),
        ColorToken.Blue => ("#215a78", "#eef5f9"),
        ColorToken.Amber => ("#86551d", "#fdf3e3"),
        ColorToken.Red => ("#a63131", "#fbeeee"),
        ColorToken.Violet => ("#654894", "#f3effa"),
        ColorToken.Orange => ("#9a4510", "#fdf0e7"),
        ColorToken.Lime => ("#4a6014", "#f3f7e5"),
        ColorToken.Teal => ("#145f58", "#e9f5f3"),
        ColorToken.Cyan => ("#0f5d70", "#e8f4f7"),
        ColorToken.Indigo => ("#3e4c9c", "#eff1fb"),
        ColorToken.Pink => ("#9a2d62", "#fbeef4"),
        _ => throw new ArgumentOutOfRangeException(nameof(color)),
    };

    // Text sizes are canvas pixels; the schema allows 8 to 96, and the clamp holds that range for
    // documents that reach the CLI without schema validation.
    private static int FontPx(int? size, int fallback) => size is { } px ? Math.Clamp(px, 8, 96) : fallback;

    // Inter is the canvas's typeface. An exported image cannot load a web font, so a reader without
    // it sees the system's sans-serif.
    private static string Family(FontFamily? family) => family switch
    {
        FontFamily.Serif => "serif",
        FontFamily.Mono => "monospace",
        _ => "Inter, sans-serif",
    };

    /// <summary>
    /// An SVG path along the points of <see cref="ConnectionRoute.Rounded"/>: straight to each corner, then
    /// around it, with a small arc over every line of <paramref name="others"/> that it crosses.
    /// </summary>
    private static string Path(List<ConnectionRoute.Point> points, List<ConnectionRoute.Upright> others)
    {
        var path = new StringBuilder(Invariant($"M{points[0].X:0.##},{points[0].Y:0.##}"));
        for (int i = 0; i + 1 < points.Count; i += 3)
        {
            AppendHops(path, points, i, others);
            path.Append(Invariant($" L{points[i + 1].X:0.##},{points[i + 1].Y:0.##}"));
            if (i + 3 < points.Count)
            {
                path.Append(Invariant($" Q{points[i + 2].X:0.##},{points[i + 2].Y:0.##} {points[i + 3].X:0.##},{points[i + 3].Y:0.##}"));
            }
        }

        return path.ToString();
    }

    private static void AppendHops(StringBuilder path, List<ConnectionRoute.Point> points, int index, List<ConnectionRoute.Upright> others)
    {
        bool right = points[index + 1].X > points[index].X;
        double y = points[index + 1].Y;
        List<ConnectionRoute.Hop> hops = ConnectionRoute.Hops(points, index, others);
        if (!right)
        {
            hops.Reverse();
        }

        foreach (ConnectionRoute.Hop hop in hops)
        {
            double top = y - hop.Height;
            double width = Math.Min(hop.Height, (hop.To - hop.From) / 2);
            (double from, double to, double step, int sweep) = right ? (hop.From, hop.To, width, 1) : (hop.To, hop.From, -width, 0);
            path.Append(Invariant($" L{from:0.##},{y:0.##} A{width:0.##},{hop.Height:0.##} 0 0 {sweep} {from + step:0.##},{top:0.##} L{to - step:0.##},{top:0.##} A{width:0.##},{hop.Height:0.##} 0 0 {sweep} {to:0.##},{y:0.##}"));
        }
    }

    /// <summary>The corners of a drawn arrow, at places an image can have.</summary>
    private static ConnectionRoute.Point[] Corners(Annotation arrow) =>
        [.. (arrow.Points ?? []).Select(p => new ConnectionRoute.Point(Clamp(p.X), Clamp(p.Y)))];

    // The canvas's arrowhead, in the line's own color. Markers cannot inherit a color in every viewer,
    // so each color used has its own; ids are "arrow" and "arrow-<color>".
    private static string Marker(string id, string color) =>
        $"<marker id=\"{id}\" viewBox=\"-10 -10 20 20\" refX=\"0\" refY=\"0\" markerWidth=\"16\" markerHeight=\"16\" orient=\"auto-start-reverse\"><path d=\"M-5-4L0 0L-5 4z\" fill=\"{color}\" stroke=\"{color}\" stroke-linejoin=\"round\"/></marker>";

    private static string MarkerId(ColorToken? color) => color is { } token ? $"arrow-{token.ToString().ToLowerInvariant()}" : "arrow";

    /// <summary>
    /// The text cut with an ellipsis to fit a width. The width is estimated from the typeface's
    /// average letter widths, because the drawing is made without a font to measure.
    /// </summary>
    private static string Fit(string text, double fontSize, double width)
    {
        double used = 0;
        int kept = 0;
        int length = 0;
        foreach (Rune rune in text.EnumerateRunes())
        {
            used += LetterWidth(rune) * fontSize;
            if (used > width)
            {
                return string.Concat(text.AsSpan(0, kept).TrimEnd(), "…");
            }

            length += rune.Utf16SequenceLength;
            if (used <= width - fontSize)
            {
                kept = length;
            }
        }

        return text;
    }

    /// <summary>The text on one line, or on two broken between words, the second cut to fit.</summary>
    private static (string First, string? Second) Wrap(string text, double fontSize, double width)
    {
        if (TextLength(text, fontSize) <= width)
        {
            return (text, null);
        }

        int end = -1;
        for (int space = text.IndexOf(' ', StringComparison.Ordinal); space > 0 && TextLength(text[..space], fontSize) <= width; space = text.IndexOf(' ', space + 1))
        {
            end = space;
        }

        return end < 0 ? (Fit(text, fontSize, width), null) : (text[..end], Fit(text[(end + 1)..].TrimStart(), fontSize, width));
    }

    private static double TextLength(string text, double fontSize) => text.EnumerateRunes().Sum(LetterWidth) * fontSize;

    // In units of the font size.
    private static double LetterWidth(Rune rune) => rune.Value switch
    {
        'i' or 'j' or 'l' or 'I' or '.' or ',' or ':' or ';' or '|' or '!' or '\'' or ' ' => 0.29,
        'f' or 't' or 'r' or '(' or ')' or '[' or ']' or '-' or '/' or '\\' or '"' => 0.4,
        'm' or 'w' or 'M' or 'W' or '@' or '%' => 0.9,
        >= 'A' and <= 'Z' => 0.7,
        >= 0x2E80 => 1.05,
        _ => 0.6,
    };

    // A connection's or arrow's label: a pill centered on the line.
    private static void AppendPill(StringBuilder svg, ConnectionRoute.Point center, string text, double fontSize, string textAttributes, bool draft)
    {
        double width = TextLength(text, fontSize) + 18;
        double height = (fontSize * 4 / 3) + 6;
        string dash = draft ? " stroke-dasharray=\"3 3\"" : string.Empty;
        svg.Append(Invariant($"  <rect x=\"{center.X - (width / 2):0.##}\" y=\"{center.Y - (height / 2):0.##}\" width=\"{width:0.##}\" height=\"{height:0.##}\" rx=\"{height / 2:0.##}\" fill=\"#ffffff\" stroke=\"{LabelBorder}\"{dash}/>\n"));
        svg.Append(Invariant($"  <text x=\"{center.X:0.##}\" y=\"{center.Y + (fontSize * 0.35):0.##}\" {textAttributes} font-size=\"{fontSize:0.##}\" text-anchor=\"middle\">{Xml(text)}</text>\n"));
    }

    private static void AppendCard(StringBuilder svg, CascadeDocument document, Node node, CardBox box) =>
        AppendCard(svg, node.Name, Subtitle(document, node), DiagramIcons.Of(node), node.Color ?? DefaultColor(node), node.Style, box);

    private static void AppendCard(StringBuilder svg, CascadeDocument document, CloudService service, CardBox box) =>
        AppendCard(svg, CloudDesign.Name(document, service), CloudDesign.Subtitle(document, service), DiagramIcons.OfService(CloudDesign.Icon(service)), service.Color ?? CloudDesign.Color(service), service.Style, box, twoLines: true);

    private static void AppendCard(StringBuilder svg, CascadeDocument document, PipelineStage stage, CardBox box) =>
        AppendCard(svg, stage.Name, StageCard.Subtitle(document, stage), DiagramIcons.OfStage(stage.Kind), stage.Color ?? StageCard.Color(stage.Kind), stage.Style, box, twoLines: true);

    // The edges of the cards underneath show that this one stands for several.
    private static void AppendClosedCard(StringBuilder svg, ClosedCard card)
    {
        (string stroke, _) = Palette(card.Color);
        CardBox box = card.Box;
        foreach (int depth in (int[])[2, 1])
        {
            svg.Append(Invariant($"  <rect x=\"{box.X + (6 * depth)}\" y=\"{box.Y + (5 * depth)}\" width=\"{box.Width - (12 * depth)}\" height=\"{box.Height}\" rx=\"8\" fill=\"#ffffff\" stroke=\"{stroke}\" stroke-opacity=\"0.5\"/>\n"));
        }

        AppendCard(svg, card.Name, card.Subtitle, DiagramIcons.ClosedGroup, card.Color, card.Style, box, twoLines: true);
    }

    private static void AppendCard(StringBuilder svg, string name, string subtitle, string icon, ColorToken color, LabelStyle? label, CardBox box, bool twoLines = false)
    {
        (string stroke, string fill) = Palette(color);
        (int x, int y, int width, int height, _) = box;
        bool narrow = width < NarrowCard;
        (int tile, int gap, double iconSize) = narrow ? (24, 8, 16d) : (40, 12, 20d);
        double iconInset = (tile - iconSize) / 2;
        int textX = x + TileInset + tile + gap;
        int textWidth = x + width - TileInset - textX;
        int nameSize = FontPx(label?.FontSize, 14);
        double nameLine = label?.FontSize is null ? 20 : nameSize * 1.25;
        (string first, string? second) = (twoLines || narrow) && height >= TwoLineCard ? Wrap(name, nameSize, textWidth) : (Fit(name, nameSize, textWidth), null);
        // A name on two lines is set tighter, so that it and the second line fit the card.
        nameLine = second is null ? nameLine : 18;
        double nameHeight = second is null ? nameLine : nameLine * 2;
        double top = y + ((height - nameHeight - 16) / 2);
        string nameText = second is null ? Xml(first) : Invariant($"{Xml(first)} <tspan x=\"{textX}\" dy=\"{nameLine:0.##}\">{Xml(second)}</tspan>");

        // The card's soft shadow, as an offset shape: filters are not drawn by every viewer.
        svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y + 2}\" width=\"{width}\" height=\"{height}\" rx=\"8\" fill=\"{Ink}\" fill-opacity=\"0.07\"/>\n"));
        svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{width}\" height=\"{height}\" rx=\"8\" fill=\"#ffffff\" stroke=\"{stroke}\"/>\n"));
        svg.Append(Invariant($"  <rect x=\"{x + TileInset}\" y=\"{y + ((height - tile) / 2)}\" width=\"{tile}\" height=\"{tile}\" rx=\"6\" fill=\"{fill}\"/>\n"));
        svg.Append(Invariant($"  <g transform=\"translate({x + TileInset + iconInset:0.##} {y + ((height - iconSize) / 2):0.##}) scale({iconSize / 24:0.####})\" fill=\"none\" color=\"{stroke}\" stroke=\"{stroke}\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">{icon}</g>\n"));
        svg.Append(Invariant($"  <text x=\"{textX}\" y=\"{top + (nameLine / 2) + (nameSize * 0.35):0.##}\" font-family=\"{Family(label?.FontFamily)}\" font-size=\"{nameSize}\"{FontStyle(label?.Bold, label?.Italic, " font-weight=\"600\"")} fill=\"{Ink}\">{nameText}</text>\n"));
        svg.Append(Invariant($"  <text x=\"{textX}\" y=\"{top + nameHeight + 12.2:0.##}\" font-family=\"{Family(null)}\" font-size=\"12\" fill=\"{MutedInk}\">{Xml(Fit(subtitle, 12, textWidth))}</text>\n"));
    }

    // A card's second line, as the canvas shows it: the technology chosen for a described component,
    // else what the component is, by the designer's own label when a custom component has one.
    private static string Subtitle(CascadeDocument document, Node node)
    {
        if (node is DescriptiveNode)
        {
            foreach (TechnologySelection item in document.Design.Technologies.Where(t => t.Scope.Level == ScopeLevel.Component && t.Scope.TargetId == node.Id))
            {
                if (item.Choice is { } choice && CatalogSet.Embedded.Dependencies.FindComponentChoice(choice) is var (_, entry))
                {
                    return entry.Label;
                }
            }
        }

        return node is CustomNode { Spec.Label: { Length: > 0 } label } ? label : PlanLabels.NodeKind(node);
    }

    private static string Width(StrokeWidth? width, string fallback) => width switch
    {
        StrokeWidth.Thin => "1",
        StrokeWidth.Medium => "2",
        StrokeWidth.Thick => "4",
        _ => fallback,
    };

    private static string Dash(StrokeStyle? stroke, string fallback = "") => stroke switch
    {
        StrokeStyle.Dashed => " stroke-dasharray=\"8 6\"",
        StrokeStyle.Dotted => " stroke-dasharray=\"2 4\"",
        StrokeStyle.Solid => string.Empty,
        _ => fallback,
    };

    private static string FillOf(FillColor? fill, string fallback) => fill switch
    {
        FillColor.None => "none",
        FillColor.Slate => Palette(ColorToken.Slate).Fill,
        FillColor.Green => Palette(ColorToken.Green).Fill,
        FillColor.Blue => Palette(ColorToken.Blue).Fill,
        FillColor.Amber => Palette(ColorToken.Amber).Fill,
        FillColor.Red => Palette(ColorToken.Red).Fill,
        FillColor.Violet => Palette(ColorToken.Violet).Fill,
        FillColor.Orange => Palette(ColorToken.Orange).Fill,
        FillColor.Lime => Palette(ColorToken.Lime).Fill,
        FillColor.Teal => Palette(ColorToken.Teal).Fill,
        FillColor.Cyan => Palette(ColorToken.Cyan).Fill,
        FillColor.Indigo => Palette(ColorToken.Indigo).Fill,
        FillColor.Pink => Palette(ColorToken.Pink).Fill,
        _ => fallback,
    };

    // Text colors are the palette's strong tints, which meet 4.5:1 on white and on every soft fill.
    private static string TextFill(ColorToken? color, string fallback) => color is { } token ? Palette(token).Stroke : fallback;

    private static string FontStyle(bool? bold, bool? italic, string normalWeight = "")
    {
        string weight = bold switch
        {
            true => " font-weight=\"700\"",
            false => " font-weight=\"400\"",
            _ => normalWeight,
        };
        return weight + (italic == true ? " font-style=\"italic\"" : string.Empty);
    }

    private static ColorToken DefaultColor(Node node) => node switch
    {
        ServiceNode or WorkerNode or FunctionNode or AgentNode or ToolServerNode => ColorToken.Green,
        BrokerNode or CacheNode => ColorToken.Amber,
        DatabaseNode or ObjectStorageNode or VectorIndexNode => ColorToken.Blue,
        _ => ColorToken.Slate,
    };

    /// <summary>
    /// Draws one page: its components, cloud services and pipeline stages, the lines between them and
    /// its annotations. Parts of the <paramref name="unplaced"/> kinds that are on no page are drawn in
    /// a row below, so every part appears in at least one diagram. A closed group is one card; a plan passes
    /// its pages with every group open.
    /// </summary>
    public static string Render(CascadeDocument document, Page page, PageParts unplaced)
    {
        Dictionary<PartKey, CardBox> boxes = PageContent.Boxes(document, page, unplaced);
        List<ClosedCard> closed = ClosedGroups.On(document, page, boxes);
        if (closed.Count > 0)
        {
            page = ClosedGroups.Fold(page, closed, boxes);
            foreach (ClosedCard card in closed)
            {
                foreach (PartKey part in card.Parts)
                {
                    boxes.Remove(part);
                }

                boxes.Add(card.Key, card.Box);
            }
        }

        var extents = new List<(int X, int Y, int Right, int Bottom)>();
        extents.AddRange(boxes.Values.Select(b => (b.X, b.Y, b.Right, b.Bottom)));
        extents.AddRange(page.Annotations.Select(Extent));
        extents.AddRange(page.Layout.Groups.Select(g => (Clamp(g.X), Clamp(g.Y), Clamp(g.X) + ClampSize(g.Width), Clamp(g.Y) + ClampSize(g.Height))));
        if (extents.Count == 0)
        {
            extents.Add((0, 0, CardBox.StandardWidth, CardBox.StandardHeight));
        }

        int minX = extents.Min(b => b.X) - Padding;
        int minY = extents.Min(b => b.Y) - Padding;
        int width = extents.Max(b => b.Right) + Padding - minX;
        int height = extents.Max(b => b.Bottom) + Padding - minY;

        int displayWidth = Math.Min(width, MaxDisplayWidth);
        int displayHeight = (int)Math.Max(1, (long)height * displayWidth / width);

        string title = $"{Xml(document.Name)}: {Xml(page.Name)}";
        var svg = new StringBuilder();
        svg.Append(Invariant($"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"{minX} {minY} {width} {height}\" width=\"{displayWidth}\" height=\"{displayHeight}\" role=\"img\" aria-label=\"{title}\">\n"));
        svg.Append("  <title>").Append(title).Append("</title>\n");
        svg.Append("  <defs>").Append(Marker(MarkerId(null), Line));
        foreach (ColorToken color in page.Annotations.Where(a => a.Shape == AnnotationShape.Arrow).Select(a => a.Color).OfType<ColorToken>().Distinct().Order())
        {
            svg.Append(Marker(MarkerId(color), Palette(color).Stroke));
        }

        svg.Append("</defs>\n");
        svg.Append(Invariant($"  <rect x=\"{minX}\" y=\"{minY}\" width=\"{width}\" height=\"{height}\" fill=\"{Background}\"/>\n"));

        // Group frames are the backdrop, as on the canvas: a dashed outline with the group's name.
        foreach (GroupBounds bounds in page.Layout.Groups)
        {
            Group? group = document.Groups.FirstOrDefault(g => string.Equals(g.Id, bounds.GroupId, StringComparison.Ordinal));
            if (group is not null)
            {
                AppendGroup(svg, group, bounds);
            }
        }

        var routes = new List<(PageLine Line, List<ConnectionRoute.Point> Points)>();
        foreach (PageLine line in ClosedGroups.Fold(PageLines.Of(document), closed))
        {
            if (line.From != line.To && boxes.TryGetValue(line.From, out CardBox from) && boxes.TryGetValue(line.To, out CardBox to))
            {
                routes.Add((line, ConnectionRoute.Rounded(ConnectionRoute.Between(from, to))));
            }
        }

        // Every line hops over the others, whatever is drawn first.
        List<ConnectionRoute.Upright> uprights =
        [
            .. routes.SelectMany(r => ConnectionRoute.Uprights(r.Points)),
            .. page.Annotations.Where(a => a.Shape == AnnotationShape.Arrow && a.Points is { Count: > 1 }).SelectMany(a => ConnectionRoute.Uprights(ConnectionRoute.Rounded(Corners(a)))),
        ];
        (int Layer, Action Draw)[] items = [.. Items(svg, document, page, boxes, closed, uprights).OrderBy(i => i.Layer)];
        foreach ((_, Action draw) in items.Where(i => i.Layer < 0))
        {
            draw();
        }

        var labels = new List<ConnectionRoute.Label>();
        var undecided = new HashSet<string>(StringComparer.Ordinal);
        foreach ((PageLine line, List<ConnectionRoute.Point> points) in routes)
        {
            string dash = line.Style switch
            {
                PageLineStyle.Undecided => " stroke-dasharray=\"2 4\"",
                PageLineStyle.Message => " stroke-dasharray=\"6 4\"",
                _ => string.Empty,
            };
            svg.Append(Invariant($"  <path d=\"{Path(points, uprights)}\" fill=\"none\" stroke=\"{Line}\" stroke-width=\"1.5\"{dash} marker-end=\"url(#arrow)\"/>\n"));
            if (line.Label is { } text)
            {
                if (line.Style == PageLineStyle.Undecided)
                {
                    undecided.Add(line.Id);
                }

                labels.Add(new ConnectionRoute.Label(line.Id, Fit(text, 12, MaxArrowLabelWidth), points));
            }
        }

        foreach ((_, Action draw) in items.Where(i => i.Layer >= 0))
        {
            draw();
        }

        // Labels come last: where two cards sit close together, a label stays readable above them.
        Dictionary<string, ConnectionRoute.Point> placed = ConnectionRoute.Place(labels);
        foreach (ConnectionRoute.Label label in labels)
        {
            if (placed.TryGetValue(label.Id, out ConnectionRoute.Point center))
            {
                bool draft = undecided.Contains(label.Id);
                AppendPill(svg, center, label.Text, 12, $"font-family=\"{Family(null)}\" font-weight=\"500\"{(draft ? " font-style=\"italic\"" : string.Empty)} fill=\"{Ink}\"", draft);
            }
        }

        return svg.Append("  <!--\n").Append(DiagramIcons.License.ReplaceLineEndings("\n")).Append("\n  -->\n</svg>\n").ToString();
    }

    // Everything on the page except frames and connections, in the canvas's order. Items on the same
    // layer keep this order, so the caller's sort must be stable.
    private static IEnumerable<(int Layer, Action Draw)> Items(StringBuilder svg, CascadeDocument document, Page page, Dictionary<PartKey, CardBox> boxes, List<ClosedCard> closed, List<ConnectionRoute.Upright> uprights)
    {
        foreach (Annotation annotation in page.Annotations)
        {
            bool stroke = annotation.Shape is AnnotationShape.Arrow or AnnotationShape.Draw;
            yield return (annotation.Layer ?? (stroke ? StrokeLayer : ShapeLayer), () => AppendAnnotation(svg, annotation, uprights));
        }

        foreach (Node node in document.Nodes)
        {
            if (boxes.TryGetValue(PartKey.Of(node), out CardBox box))
            {
                yield return (box.Layer, () => AppendCard(svg, document, node, box));
            }
        }

        foreach (CloudService service in document.Design.Delivery.Services)
        {
            if (boxes.TryGetValue(PartKey.Of(service), out CardBox box))
            {
                yield return (box.Layer, () => AppendCard(svg, document, service, box));
            }
        }

        foreach (PipelineStage stage in document.Design.Delivery.Pipeline.Stages)
        {
            if (boxes.TryGetValue(PartKey.Of(stage), out CardBox box))
            {
                yield return (box.Layer, () => AppendCard(svg, document, stage, box));
            }
        }

        foreach (ClosedCard card in closed)
        {
            yield return (card.Box.Layer, () => AppendClosedCard(svg, card));
        }
    }

    private static int Clamp(int? value) => Math.Clamp(value ?? 0, -MaxCoordinate, MaxCoordinate);

    private static int ClampSize(int? value) => Math.Clamp(value ?? 1, 1, MaxCoordinate);

    // The rectangle an annotation covers, for the drawing's bounds.
    internal static (int X, int Y, int Right, int Bottom) Extent(Annotation annotation)
    {
        if (annotation.Shape is AnnotationShape.Arrow or AnnotationShape.Draw)
        {
            IReadOnlyList<CanvasPoint> points = annotation.Points ?? [];
            if (points.Count == 0)
            {
                return (0, 0, 0, 0);
            }

            return (points.Min(p => Clamp(p.X)), points.Min(p => Clamp(p.Y)), points.Max(p => Clamp(p.X)), points.Max(p => Clamp(p.Y)));
        }

        int x = Clamp(annotation.X);
        int y = Clamp(annotation.Y);
        return (x, y, x + ClampSize(annotation.Width), y + ClampSize(annotation.Height));
    }

    // A group's frame and its name (free text: escaped, cut to fit), drawn from its page bounds.
    private static void AppendGroup(StringBuilder svg, Group group, GroupBounds bounds)
    {
        ShapeStyle? style = group.Style;
        int x = Clamp(bounds.X);
        int y = Clamp(bounds.Y);
        int w = ClampSize(bounds.Width);
        int h = ClampSize(bounds.Height);
        svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{w}\" height=\"{h}\" rx=\"12\" fill=\"{FillOf(style?.Fill, "#f9faf7")}\" stroke=\"{Line}\" stroke-width=\"{Width(style?.StrokeWidth, "1")}\"{Dash(style?.Stroke, " stroke-dasharray=\"6 4\"")}/>\n"));
        string name = Truncate(group.Name, Math.Max(4, (w - 24) / 7));
        if (name.Length == 0)
        {
            return;
        }

        int textX = style?.Align switch
        {
            TextAlign.Center => x + (w / 2),
            TextAlign.Right => x + w - 12,
            _ => x + 13,
        };
        string anchor = style?.Align switch
        {
            TextAlign.Center => " text-anchor=\"middle\"",
            TextAlign.Right => " text-anchor=\"end\"",
            _ => string.Empty,
        };
        svg.Append(Invariant($"  <text x=\"{textX}\" y=\"{y + 18}\" font-family=\"{Family(style?.FontFamily)}\" font-size=\"{FontPx(style?.FontSize, 12)}\"{FontStyle(style?.Bold, style?.Italic, " font-weight=\"600\"")} fill=\"{TextFill(style?.TextColor, MutedInk)}\"{anchor}>{Xml(name)}</text>\n"));
    }

    // Annotation text is the designer's free text: escaped for XML, split into at most four lines,
    // each cut to fit, and drawn as plain text content (never markup or links).
    private static void AppendAnnotation(StringBuilder svg, Annotation annotation, List<ConnectionRoute.Upright> uprights)
    {
        ColorToken color = annotation.Color ?? (annotation.Shape == AnnotationShape.Note ? ColorToken.Amber : ColorToken.Slate);
        (string stroke, string fill) = Palette(color);
        if (annotation.Shape == AnnotationShape.Arrow)
        {
            ConnectionRoute.Point[] corners = Corners(annotation);
            if (corners.Length < 2)
            {
                return;
            }

            ShapeStyle? line = annotation.Style;
            // Drawn like a connection: an arrow with no color of its own uses the connections' line
            // color and 1.5 px weight, and its bends are rounded the same way.
            string marker = MarkerId(annotation.Color);
            string heads = line?.Arrowheads switch
            {
                Arrowheads.None => string.Empty,
                Arrowheads.Both => $" marker-start=\"url(#{marker})\" marker-end=\"url(#{marker})\"",
                _ => $" marker-end=\"url(#{marker})\"",
            };
            svg.Append(Invariant($"  <path d=\"{Path(ConnectionRoute.Rounded(corners), uprights)}\" fill=\"none\" stroke=\"{(annotation.Color is null ? Line : stroke)}\" stroke-width=\"{Width(line?.StrokeWidth, "1.5")}\" stroke-linejoin=\"round\"{Dash(line?.Stroke)}{heads}/>\n"));
            int labelSize = FontPx(line?.FontSize, 12);
            string label = Fit(annotation.Text.Replace('\n', ' ').Trim(), labelSize, MaxArrowLabelWidth);
            if (label.Length > 0)
            {
                AppendPill(svg, ConnectionRoute.Anchor(corners), label, labelSize, $"font-family=\"{Family(line?.FontFamily)}\"{FontStyle(line?.Bold, line?.Italic, " font-weight=\"500\"")} fill=\"{TextFill(line?.TextColor, Ink)}\"", draft: false);
            }

            return;
        }

        if (annotation.Shape == AnnotationShape.Draw)
        {
            IReadOnlyList<CanvasPoint> points = annotation.Points ?? [];
            if (points.Count > 0)
            {
                svg.Append(Invariant($"  <path d=\"{Stroke(points)}\" fill=\"none\" stroke=\"{stroke}\" stroke-width=\"{Width(annotation.Style?.StrokeWidth, "2")}\" stroke-linecap=\"round\" stroke-linejoin=\"round\"{Dash(annotation.Style?.Stroke)}/>\n"));
            }

            return;
        }

        ShapeStyle? style = annotation.Style;
        string boxFill = FillOf(style?.Fill, fill);
        string dash = Dash(style?.Stroke);

        int x = Clamp(annotation.X);
        int y = Clamp(annotation.Y);
        int w = ClampSize(annotation.Width);
        int h = ClampSize(annotation.Height);
        switch (annotation.Shape)
        {
            case AnnotationShape.Rectangle:
                svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{w}\" height=\"{h}\" rx=\"4\" fill=\"{boxFill}\" stroke=\"{stroke}\" stroke-width=\"{Width(style?.StrokeWidth, "1.5")}\"{dash}/>\n"));
                break;
            case AnnotationShape.Ellipse:
                svg.Append(Invariant($"  <ellipse cx=\"{x + (w / 2)}\" cy=\"{y + (h / 2)}\" rx=\"{w / 2}\" ry=\"{h / 2}\" fill=\"{boxFill}\" stroke=\"{stroke}\" stroke-width=\"{Width(style?.StrokeWidth, "1.5")}\"{dash}/>\n"));
                break;
            case AnnotationShape.Diamond:
                svg.Append(Invariant($"  <polygon points=\"{x + (w / 2)},{y} {x + w},{y + (h / 2)} {x + (w / 2)},{y + h} {x},{y + (h / 2)}\" fill=\"{boxFill}\" stroke=\"{stroke}\" stroke-width=\"{Width(style?.StrokeWidth, "1.5")}\"{dash}/>\n"));
                break;
            case AnnotationShape.Note:
                svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{w}\" height=\"{h}\" fill=\"{boxFill}\" stroke=\"{stroke}\" stroke-width=\"{Width(style?.StrokeWidth, "1")}\"{dash}/>\n"));
                break;
            default:
                break;
        }

        string[] lines = annotation.Text.Split('\n');
        int maxRunes = Math.Max(4, (w - 16) / 7);
        bool centered = annotation.Shape is AnnotationShape.Ellipse or AnnotationShape.Diamond or AnnotationShape.Rectangle;
        TextAlign align = style?.Align ?? (centered ? TextAlign.Center : TextAlign.Left);
        int textX = align switch
        {
            TextAlign.Center => x + (w / 2),
            TextAlign.Right => x + w - 8,
            _ => x + 8,
        };
        string anchor = align switch
        {
            TextAlign.Center => " text-anchor=\"middle\"",
            TextAlign.Right => " text-anchor=\"end\"",
            _ => string.Empty,
        };
        int fontSize = FontPx(style?.FontSize, 13);
        string family = Family(style?.FontFamily);
        string textFill = TextFill(style?.TextColor, Ink);
        string fontStyle = FontStyle(style?.Bold, style?.Italic);
        int shown = Math.Min(4, lines.Length);
        int firstY = centered ? y + (h / 2) - ((shown - 1) * 8) + 4 : y + 20;
        for (int i = 0; i < shown; i++)
        {
            string line = Truncate(lines[i].TrimEnd('\r'), maxRunes);
            if (line.Length == 0)
            {
                continue;
            }

            svg.Append(Invariant($"  <text x=\"{textX}\" y=\"{firstY + (i * (fontSize + 3))}\" font-family=\"{family}\" font-size=\"{fontSize}\"{fontStyle} fill=\"{textFill}\"{anchor}>{Xml(line)}</text>\n"));
        }
    }

    // A pen stroke as the canvas draws it: a curve from the middle of one piece to the middle of the
    // next, bending around the point between them, so a hand-drawn line has no corners.
    private static string Stroke(IReadOnlyList<CanvasPoint> points)
    {
        var path = new StringBuilder(Invariant($"M{Clamp(points[0].X)},{Clamp(points[0].Y)}"));
        for (int i = 1; i < points.Count - 1; i++)
        {
            double middleX = (Clamp(points[i].X) + Clamp(points[i + 1].X)) / 2.0;
            double middleY = (Clamp(points[i].Y) + Clamp(points[i + 1].Y)) / 2.0;
            path.Append(Invariant($" Q{Clamp(points[i].X)},{Clamp(points[i].Y)} {middleX:0.##},{middleY:0.##}"));
        }

        return path.Append(Invariant($" L{Clamp(points[^1].X)},{Clamp(points[^1].Y)}")).ToString();
    }

    private static string Truncate(string text, int maxRunes)
    {
        Rune[] runes = [.. text.EnumerateRunes()];
        return runes.Length <= maxRunes ? text : string.Concat(runes.Take(maxRunes - 1).Select(r => r.ToString())) + "…";
    }

    /// <summary>
    /// Text for XML content and attribute values: the five special characters become entities, line
    /// breaks and tabs become spaces, and characters XML 1.0 forbids (other controls, unpaired
    /// surrogates) are dropped.
    /// </summary>
    internal static string Xml(string text)
    {
        var builder = new StringBuilder(text.Length);
        for (int i = 0; i < text.Length; i++)
        {
            char c = text[i];
            if (char.IsHighSurrogate(c) && i + 1 < text.Length && char.IsLowSurrogate(text[i + 1]))
            {
                builder.Append(c).Append(text[++i]);
                continue;
            }

            switch (c)
            {
                case '&': builder.Append("&amp;"); break;
                case '<': builder.Append("&lt;"); break;
                case '>': builder.Append("&gt;"); break;
                case '"': builder.Append("&quot;"); break;
                case '\'': builder.Append("&apos;"); break;
                case '\t' or '\n' or '\r': builder.Append(' '); break;
                case < ' ' or '￾' or '￿': break;
                case >= '\uD800' and <= '\uDFFF': break;
                default: builder.Append(c); break;
            }
        }

        return builder.ToString();
    }
}
