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
    // The canvas card size, so arrows routed to a card's outline touch the drawn box.
    private const int BoxWidth = 240;
    private const int BoxHeight = 72;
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

    // Generic families only: an exported image cannot load the app's web fonts.
    private static string Family(FontFamily? family) => family switch
    {
        FontFamily.Serif => "serif",
        FontFamily.Mono => "monospace",
        _ => "sans-serif",
    };

    /// <summary>
    /// Where an arrow's label goes, by the canvas's rule: the middle of the longest horizontal run
    /// (consecutive same-direction segments joined; on a tie the later run), or of the longest
    /// vertical run when every horizontal run is shorter than 32 px; with no horizontal or vertical
    /// run at all, the middle of the longest segment.
    /// </summary>
    private static (double X, double Y) LabelAnchor(IReadOnlyList<CanvasPoint> points)
    {
        const int MinLabelRun = 32;
        var runs = new List<(bool Horizontal, int FromX, int FromY, int ToX, int ToY)>();
        for (int i = 1; i < points.Count; i++)
        {
            (int fx, int fy) = (Clamp(points[i - 1].X), Clamp(points[i - 1].Y));
            (int tx, int ty) = (Clamp(points[i].X), Clamp(points[i].Y));
            bool horizontal = fy == ty;
            if ((fx == tx && fy == ty) || (fx != tx && fy != ty))
            {
                continue;
            }

            if (runs.Count > 0 && runs[^1].Horizontal == horizontal && runs[^1].ToX == fx && runs[^1].ToY == fy)
            {
                runs[^1] = runs[^1] with { ToX = tx, ToY = ty };
            }
            else
            {
                runs.Add((horizontal, fx, fy, tx, ty));
            }
        }

        static int Length((bool Horizontal, int FromX, int FromY, int ToX, int ToY) run) =>
            Math.Abs(run.ToX - run.FromX) + Math.Abs(run.ToY - run.FromY);

        (bool Horizontal, int FromX, int FromY, int ToX, int ToY)? Longest(bool horizontal)
        {
            (bool Horizontal, int FromX, int FromY, int ToX, int ToY)? best = null;
            foreach (var run in runs.Where(r => r.Horizontal == horizontal))
            {
                if (best is null || Length(run) >= Length(best.Value))
                {
                    best = run;
                }
            }

            return best;
        }

        var across = Longest(true);
        var upDown = Longest(false);
        var chosen = across is { } a && (Length(a) >= MinLabelRun || upDown is null) ? across : upDown;
        if (chosen is { } c)
        {
            return ((c.FromX + c.ToX) / 2.0, (c.FromY + c.ToY) / 2.0);
        }

        int bestSegment = 0;
        double Span(int j) => Math.Sqrt(Math.Pow(Clamp(points[j + 1].X) - Clamp(points[j].X), 2) + Math.Pow(Clamp(points[j + 1].Y) - Clamp(points[j].Y), 2));
        for (int i = 1; i < points.Count - 1; i++)
        {
            if (Span(i) > Span(bestSegment))
            {
                bestSegment = i;
            }
        }

        return ((Clamp(points[bestSegment].X) + Clamp(points[bestSegment + 1].X)) / 2.0, (Clamp(points[bestSegment].Y) + Clamp(points[bestSegment + 1].Y)) / 2.0);
    }

    /// <summary>
    /// An SVG path through the points with each bend rounded by up to 10 px (a quadratic curve at the
    /// corner, smaller where a leg is shorter than two radii), the rule the canvas uses for arrows.
    /// </summary>
    private static string RoundedPath(IReadOnlyList<CanvasPoint> points)
    {
        const double Radius = 10;
        var path = new StringBuilder(Invariant($"M{Clamp(points[0].X)},{Clamp(points[0].Y)}"));
        for (int i = 1; i < points.Count - 1; i++)
        {
            (double ax, double ay) = (Clamp(points[i - 1].X), Clamp(points[i - 1].Y));
            (double px, double py) = (Clamp(points[i].X), Clamp(points[i].Y));
            (double bx, double by) = (Clamp(points[i + 1].X), Clamp(points[i + 1].Y));
            double toA = Math.Sqrt(((ax - px) * (ax - px)) + ((ay - py) * (ay - py)));
            double toB = Math.Sqrt(((bx - px) * (bx - px)) + ((by - py) * (by - py)));
            double r = Math.Min(Radius, Math.Min(toA / 2, toB / 2));
            double fx = px + (toA == 0 ? 0 : (ax - px) / toA * r);
            double fy = py + (toA == 0 ? 0 : (ay - py) / toA * r);
            double tx = px + (toB == 0 ? 0 : (bx - px) / toB * r);
            double ty = py + (toB == 0 ? 0 : (by - py) / toB * r);
            path.Append(Invariant($" L{fx:0.##},{fy:0.##} Q{px},{py} {tx:0.##},{ty:0.##}"));
        }

        path.Append(Invariant($" L{Clamp(points[^1].X)},{Clamp(points[^1].Y)}"));
        return path.ToString();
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
        boxes.AddRange(page.Layout.Groups.Select(g => (Clamp(g.X), Clamp(g.Y), Clamp(g.X) + ClampSize(g.Width), Clamp(g.Y) + ClampSize(g.Height))));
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

        // Group frames are the backdrop, as on the canvas: a dashed outline with the group's name.
        foreach (GroupBounds bounds in page.Layout.Groups)
        {
            Group? group = document.Groups.FirstOrDefault(g => string.Equals(g.Id, bounds.GroupId, StringComparison.Ordinal));
            if (group is not null)
            {
                AppendGroup(svg, group, bounds);
            }
        }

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
            LabelStyle? label = node.Style;
            svg.Append(Invariant($"  <text x=\"{x + 16}\" y=\"{y + 31}\" font-family=\"{Family(label?.FontFamily)}\" font-size=\"{FontPx(label?.FontSize, 15)}\"{FontStyle(label?.Bold, label?.Italic, " font-weight=\"600\"")} fill=\"#14261c\">{Xml(Truncate(node.Name, MaxLabelRunes))}</text>\n"));
            svg.Append(Invariant($"  <text x=\"{x + 16}\" y=\"{y + 51}\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#4d5a52\">{Xml(PlanLabels.NodeKind(node))}</text>\n"));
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

    // A group's frame and its name (free text: escaped, cut to fit), drawn from its page bounds.
    private static void AppendGroup(StringBuilder svg, Group group, GroupBounds bounds)
    {
        ShapeStyle? style = group.Style;
        int x = Clamp(bounds.X);
        int y = Clamp(bounds.Y);
        int w = ClampSize(bounds.Width);
        int h = ClampSize(bounds.Height);
        svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{w}\" height=\"{h}\" rx=\"12\" fill=\"{FillOf(style?.Fill, "#f7f8f6")}\" stroke=\"#8a958e\" stroke-width=\"{Width(style?.StrokeWidth, "1")}\"{Dash(style?.Stroke, " stroke-dasharray=\"6 4\"")}/>\n"));
        string name = Truncate(group.Name, Math.Max(4, (w - 24) / 7));
        if (name.Length == 0)
        {
            return;
        }

        int textX = style?.Align switch
        {
            TextAlign.Center => x + (w / 2),
            TextAlign.Right => x + w - 12,
            _ => x + 12,
        };
        string anchor = style?.Align switch
        {
            TextAlign.Center => " text-anchor=\"middle\"",
            TextAlign.Right => " text-anchor=\"end\"",
            _ => string.Empty,
        };
        svg.Append(Invariant($"  <text x=\"{textX}\" y=\"{y + 18}\" font-family=\"{Family(style?.FontFamily)}\" font-size=\"{FontPx(style?.FontSize, 12)}\"{FontStyle(style?.Bold, style?.Italic, " font-weight=\"600\"")} fill=\"{TextFill(style?.TextColor, "#4d5a52")}\"{anchor}>{Xml(name)}</text>\n"));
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

            ShapeStyle? line = annotation.Style;
            // Drawn like a connection: an arrow with no color of its own uses the connections' line
            // color and 1.5 px weight, and its bends are rounded as the canvas draws them.
            string arrowStroke = annotation.Color is null ? "#3f4a44" : stroke;
            string heads = line?.Arrowheads switch
            {
                Arrowheads.None => string.Empty,
                Arrowheads.Both => " marker-start=\"url(#arrow)\" marker-end=\"url(#arrow)\"",
                _ => " marker-end=\"url(#arrow)\"",
            };
            svg.Append(Invariant($"  <path d=\"{RoundedPath(points)}\" fill=\"none\" stroke=\"{arrowStroke}\" stroke-width=\"{Width(line?.StrokeWidth, "1.5")}\" stroke-linejoin=\"round\"{Dash(line?.Stroke)}{heads}/>\n"));
            string label = Truncate(annotation.Text.Replace('\n', ' ').Trim(), MaxLabelRunes * 2);
            if (label.Length > 0)
            {
                (double lx, double ly) = LabelAnchor(points);
                svg.Append(Invariant($"  <text x=\"{lx:0.##}\" y=\"{ly - 6:0.##}\" font-family=\"{Family(line?.FontFamily)}\" font-size=\"{FontPx(line?.FontSize, 12)}\"{FontStyle(line?.Bold, line?.Italic)} fill=\"{TextFill(line?.TextColor, "#202923")}\" text-anchor=\"middle\">{Xml(label)}</text>\n"));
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
        string textFill = TextFill(style?.TextColor, "#202923");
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

    // Positions of the components on this page; with includeUnplaced, components placed on no page
    // go in a row below the rest, in document order. The first position recorded for a node wins.
    internal static Dictionary<string, (int X, int Y)> Positions(CascadeDocument document, Page page, bool includeUnplaced)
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
