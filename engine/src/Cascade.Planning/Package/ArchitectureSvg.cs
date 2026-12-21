using System.Text;
using Cascade.Planning.Labels;
using static System.FormattableString;

namespace Cascade.Planning.Package;

/// <summary>
/// Draws one page as a static SVG: components at their canvas positions, straight connection lines
/// and the page's annotations. Only integer coordinates are written, so the output does not depend on number formatting.
/// The drawing has no scripts, links, external references or embedded content.
/// </summary>
internal static class ArchitectureSvg
{
    private const int BoxWidth = 200;
    private const int BoxHeight = 64;
    private const int Padding = 40;
    private const int MaxLabelRunes = 26;

    // Displayed width cap; the viewBox keeps the full drawing, so a far-flung layout scales down.
    private const int MaxDisplayWidth = 1600;

    // The schema's coordinate range. Clamping keeps every sum below int overflow (and the drawing
    // width positive) for documents that reach the CLI without schema validation.
    private const int MaxCoordinate = 100_000;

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
        _ => throw new ArgumentOutOfRangeException(nameof(color)),
    };

    private static ColorToken DefaultColor(Node node) => node switch
    {
        ServiceNode or WorkerNode or FunctionNode => ColorToken.Green,
        BrokerNode or CacheNode => ColorToken.Amber,
        DatabaseNode or ObjectStorageNode => ColorToken.Blue,
        _ => ColorToken.Slate,
    };

    /// <summary>
    /// Draws one page: its components, the connections between them and its annotations.
    /// <paramref name="includeUnplaced"/> also draws, in a row below, components placed on no page,
    /// so every component appears in at least one diagram.
    /// </summary>
    public static string Render(CascadeDocument document, Page page, bool includeUnplaced)
    {
        Dictionary<string, (int X, int Y)> positions = Positions(document, page, includeUnplaced);
        var boxes = new List<(int X, int Y, int Right, int Bottom)>();
        boxes.AddRange(positions.Values.Select(p => (p.X, p.Y, p.X + BoxWidth, p.Y + BoxHeight)));
        boxes.AddRange(page.Annotations.Select(Extent));
        if (boxes.Count == 0)
        {
            boxes.Add((0, 0, BoxWidth, BoxHeight));
        }

        int minX = boxes.Min(b => b.X) - Padding;
        int minY = boxes.Min(b => b.Y) - Padding;
        int width = boxes.Max(b => b.Right) + Padding - minX;
        int height = boxes.Max(b => b.Bottom) + Padding - minY;

        int displayWidth = Math.Min(width, MaxDisplayWidth);
        int displayHeight = (int)Math.Max(1, (long)height * displayWidth / width);

        string title = $"{Xml(document.Name)}: {Xml(page.Name)}";
        var svg = new StringBuilder();
        svg.Append(Invariant($"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"{minX} {minY} {width} {height}\" width=\"{displayWidth}\" height=\"{displayHeight}\" role=\"img\" aria-label=\"{title}\">\n"));
        svg.Append("  <title>").Append(title).Append("</title>\n");
        svg.Append("  <defs><marker id=\"arrow\" viewBox=\"0 0 10 10\" refX=\"10\" refY=\"5\" markerWidth=\"8\" markerHeight=\"8\" orient=\"auto-start-reverse\"><path d=\"M0 0L10 5L0 10z\" fill=\"#3f4a44\"/></marker></defs>\n");
        svg.Append(Invariant($"  <rect x=\"{minX}\" y=\"{minY}\" width=\"{width}\" height=\"{height}\" fill=\"#ffffff\"/>\n"));

        // Annotations other than arrows sit behind the architecture, like on the canvas.
        foreach (Annotation annotation in page.Annotations.Where(a => a.Shape != AnnotationShape.Arrow))
        {
            AppendAnnotation(svg, annotation);
        }

        foreach (Edge edge in document.Edges)
        {
            string source = ValidationContext.SourceNodeId(edge);
            string target = ValidationContext.TargetNodeId(edge);
            if (!positions.TryGetValue(source, out (int X, int Y) from) || !positions.TryGetValue(target, out (int X, int Y) to) || source == target)
            {
                continue;
            }

            (int x1, int y1) = BorderPoint(Center(to), Center(from));
            (int x2, int y2) = BorderPoint(Center(from), Center(to));
            string dash = edge is DraftEdge or UsesEdge ? " stroke-dasharray=\"6 4\"" : string.Empty;
            svg.Append(Invariant($"  <line x1=\"{x1}\" y1=\"{y1}\" x2=\"{x2}\" y2=\"{y2}\" stroke=\"#3f4a44\" stroke-width=\"1.5\"{dash} marker-end=\"url(#arrow)\"/>\n"));
            svg.Append(Invariant($"  <text x=\"{(x1 + x2) / 2}\" y=\"{((y1 + y2) / 2) - 6}\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#3f4a44\" text-anchor=\"middle\">{Xml(PlanLabels.EdgeKind(edge))}</text>\n"));
        }

        foreach (Node node in document.Nodes)
        {
            if (!positions.TryGetValue(node.Id, out (int X, int Y) position))
            {
                continue;
            }

            (int x, int y) = position;
            (string stroke, string fill) = Palette(node.Color ?? DefaultColor(node));
            svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{BoxWidth}\" height=\"{BoxHeight}\" rx=\"10\" fill=\"{fill}\" stroke=\"{stroke}\" stroke-width=\"1.5\"/>\n"));
            svg.Append(Invariant($"  <text x=\"{x + 16}\" y=\"{y + 27}\" font-family=\"sans-serif\" font-size=\"15\" font-weight=\"600\" fill=\"#14261c\">{Xml(Truncate(node.Name, MaxLabelRunes))}</text>\n"));
            svg.Append(Invariant($"  <text x=\"{x + 16}\" y=\"{y + 47}\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#4d5a52\">{Xml(PlanLabels.NodeKind(node))}</text>\n"));
        }

        foreach (Annotation annotation in page.Annotations.Where(a => a.Shape == AnnotationShape.Arrow))
        {
            AppendAnnotation(svg, annotation);
        }

        return svg.Append("</svg>\n").ToString();
    }

    private static int Clamp(int? value) => Math.Clamp(value ?? 0, -MaxCoordinate, MaxCoordinate);

    private static int ClampSize(int? value) => Math.Clamp(value ?? 1, 1, MaxCoordinate);

    // The rectangle an annotation covers, for the drawing's bounds.
    private static (int X, int Y, int Right, int Bottom) Extent(Annotation annotation)
    {
        if (annotation.Shape == AnnotationShape.Arrow)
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

    // Annotation text is the designer's free text: escaped for XML, split into at most four lines,
    // each cut to fit, and drawn as plain text content (never markup or links).
    private static void AppendAnnotation(StringBuilder svg, Annotation annotation)
    {
        ColorToken color = annotation.Color ?? (annotation.Shape == AnnotationShape.Note ? ColorToken.Amber : ColorToken.Slate);
        (string stroke, string fill) = Palette(color);
        if (annotation.Shape == AnnotationShape.Arrow)
        {
            IReadOnlyList<CanvasPoint> points = annotation.Points ?? [];
            if (points.Count < 2)
            {
                return;
            }

            string list = string.Join(" ", points.Select(p => Invariant($"{Clamp(p.X)},{Clamp(p.Y)}")));
            svg.Append(Invariant($"  <polyline points=\"{list}\" fill=\"none\" stroke=\"{stroke}\" stroke-width=\"2\" marker-end=\"url(#arrow)\"/>\n"));
            return;
        }

        int x = Clamp(annotation.X);
        int y = Clamp(annotation.Y);
        int w = ClampSize(annotation.Width);
        int h = ClampSize(annotation.Height);
        switch (annotation.Shape)
        {
            case AnnotationShape.Rectangle:
                svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{w}\" height=\"{h}\" rx=\"4\" fill=\"{fill}\" stroke=\"{stroke}\" stroke-width=\"1.5\"/>\n"));
                break;
            case AnnotationShape.Ellipse:
                svg.Append(Invariant($"  <ellipse cx=\"{x + (w / 2)}\" cy=\"{y + (h / 2)}\" rx=\"{w / 2}\" ry=\"{h / 2}\" fill=\"{fill}\" stroke=\"{stroke}\" stroke-width=\"1.5\"/>\n"));
                break;
            case AnnotationShape.Diamond:
                svg.Append(Invariant($"  <polygon points=\"{x + (w / 2)},{y} {x + w},{y + (h / 2)} {x + (w / 2)},{y + h} {x},{y + (h / 2)}\" fill=\"{fill}\" stroke=\"{stroke}\" stroke-width=\"1.5\"/>\n"));
                break;
            case AnnotationShape.Note:
                svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{w}\" height=\"{h}\" fill=\"{fill}\" stroke=\"{stroke}\" stroke-width=\"1\"/>\n"));
                break;
            default:
                break;
        }

        string[] lines = annotation.Text.Split('\n');
        int maxRunes = Math.Max(4, (w - 16) / 7);
        bool centered = annotation.Shape is AnnotationShape.Ellipse or AnnotationShape.Diamond or AnnotationShape.Rectangle;
        int textX = centered ? x + (w / 2) : x + 8;
        string anchor = centered ? " text-anchor=\"middle\"" : string.Empty;
        int shown = Math.Min(4, lines.Length);
        int firstY = centered ? y + (h / 2) - ((shown - 1) * 8) + 4 : y + 20;
        for (int i = 0; i < shown; i++)
        {
            string line = Truncate(lines[i].TrimEnd('\r'), maxRunes);
            if (line.Length == 0)
            {
                continue;
            }

            svg.Append(Invariant($"  <text x=\"{textX}\" y=\"{firstY + (i * 16)}\" font-family=\"sans-serif\" font-size=\"13\" fill=\"#202923\"{anchor}>{Xml(line)}</text>\n"));
        }
    }

    // Positions of the components on this page; with includeUnplaced, components placed on no page
    // go in a row below the rest, in document order. The first position recorded for a node wins.
    private static Dictionary<string, (int X, int Y)> Positions(CascadeDocument document, Page page, bool includeUnplaced)
    {
        var known = new Dictionary<string, (int X, int Y)>(StringComparer.Ordinal);
        foreach (NodePosition position in page.Layout.Nodes)
        {
            known.TryAdd(position.NodeId, (Math.Clamp(position.X, -MaxCoordinate, MaxCoordinate), Math.Clamp(position.Y, -MaxCoordinate, MaxCoordinate)));
        }

        var elsewhere = new HashSet<string>(document.Pages.SelectMany(p => p.Layout.Nodes.Select(n => n.NodeId)), StringComparer.Ordinal);
        var positions = new Dictionary<string, (int X, int Y)>(StringComparer.Ordinal);
        int nextX = known.Count == 0 ? 0 : known.Values.Min(p => p.X);
        int rowY = known.Count == 0 ? 0 : known.Values.Max(p => p.Y) + BoxHeight + (2 * Padding);
        foreach (Node node in document.Nodes)
        {
            if (positions.ContainsKey(node.Id))
            {
                continue;
            }

            if (known.TryGetValue(node.Id, out (int X, int Y) position))
            {
                positions[node.Id] = position;
            }
            else if (includeUnplaced && !elsewhere.Contains(node.Id))
            {
                positions[node.Id] = (nextX, rowY);
                nextX += BoxWidth + Padding;
            }
        }

        return positions;
    }

    private static (int X, int Y) Center((int X, int Y) box) => (box.X + (BoxWidth / 2), box.Y + (BoxHeight / 2));

    // Where the segment from `from` to the box centered at `center` crosses that box's border.
    private static (int X, int Y) BorderPoint((int X, int Y) from, (int X, int Y) center)
    {
        long dx = from.X - center.X;
        long dy = from.Y - center.Y;
        if (dx == 0 && dy == 0)
        {
            return center;
        }

        // Scale (dx, dy) down so it ends on the border: by the half width or the half height,
        // whichever is reached first. Integer arithmetic keeps the result exact on every host.
        long halfWidth = BoxWidth / 2;
        long halfHeight = BoxHeight / 2;
        bool hitsSide = dy == 0 || (dx != 0 && Math.Abs(dx) * halfHeight >= Math.Abs(dy) * halfWidth);
        return hitsSide
            ? (center.X + (int)(Math.Sign(dx) * halfWidth), center.Y + (int)(dy * halfWidth / Math.Abs(dx)))
            : (center.X + (int)(dx * halfHeight / Math.Abs(dy)), center.Y + (int)(Math.Sign(dy) * halfHeight));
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
