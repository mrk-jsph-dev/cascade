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
    // The canvas card size, so arrows routed to a card's outline touch the drawn box.
    private const int BoxWidth = 240;
    private const int BoxHeight = 72;
    private const int Padding = 40;

    // Inside a card: a 40 px icon tile 13 px from the edge, then the text, up to 13 px from the other edge.
    private const int TileInset = 13;
    private const int TileSize = 40;
    private const int TextX = TileInset + TileSize + 12;
    private const int TextWidth = BoxWidth - TextX - TileInset;
    private const int MaxArrowLabelWidth = 222;

    // The canvas's colors, as its design tokens name them.
    private const string Background = "#fafbf9";
    private const string Ink = "#202923";
    private const string MutedInk = "#51645a";
    private const string Line = "#7b8b81";
    private const string LabelBorder = "#738479";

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

    // Inter is the canvas's typeface. An exported image cannot load a web font, so a reader without
    // it sees the system's sans-serif.
    private static string Family(FontFamily? family) => family switch
    {
        FontFamily.Serif => "serif",
        FontFamily.Mono => "monospace",
        _ => "Inter, sans-serif",
    };

    /// <summary>An SVG path along the points of <see cref="ConnectionRoute.Rounded"/>: straight to each corner, then around it.</summary>
    private static string Path(List<ConnectionRoute.Point> points)
    {
        var path = new StringBuilder(Invariant($"M{points[0].X:0.##},{points[0].Y:0.##}"));
        for (int i = 1; i + 2 < points.Count; i += 3)
        {
            path.Append(Invariant($" L{points[i].X:0.##},{points[i].Y:0.##} Q{points[i + 1].X:0.##},{points[i + 1].Y:0.##} {points[i + 2].X:0.##},{points[i + 2].Y:0.##}"));
        }

        return path.Append(Invariant($" L{points[^1].X:0.##},{points[^1].Y:0.##}")).ToString();
    }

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

    private static void AppendCard(StringBuilder svg, CascadeDocument document, Node node, int x, int y) =>
        AppendCard(svg, node.Name, Subtitle(document, node), DiagramIcons.Of(node), node.Color ?? DefaultColor(node), node.Style, x, y);

    private static void AppendCard(StringBuilder svg, CascadeDocument document, CloudService service, int x, int y) =>
        AppendCard(svg, CloudDesign.Name(document, service), CloudDesign.Subtitle(document, service), DiagramIcons.OfService(CloudDesign.Icon(service)), CloudDesign.Color(service), null, x, y, twoLines: true);

    private static void AppendCard(StringBuilder svg, CascadeDocument document, PipelineStage stage, int x, int y) =>
        AppendCard(svg, stage.Name, StageCard.Subtitle(document, stage), DiagramIcons.OfStage(stage.Kind), StageCard.Color(stage.Kind), null, x, y, twoLines: true);

    private static void AppendCard(StringBuilder svg, string name, string subtitle, string icon, ColorToken color, LabelStyle? label, int x, int y, bool twoLines = false)
    {
        (string stroke, string fill) = Palette(color);
        int nameSize = FontPx(label?.FontSize, 14);
        double nameLine = label?.FontSize is null ? 20 : nameSize * 1.25;
        (string first, string? second) = twoLines ? Wrap(name, nameSize, TextWidth) : (Fit(name, nameSize, TextWidth), null);
        // A name on two lines is set tighter, so that it and the second line fit the card.
        nameLine = second is null ? nameLine : 18;
        double nameHeight = second is null ? nameLine : nameLine * 2;
        double top = y + ((BoxHeight - nameHeight - 16) / 2);
        string nameText = second is null ? Xml(first) : Invariant($"{Xml(first)} <tspan x=\"{x + TextX}\" dy=\"{nameLine:0.##}\">{Xml(second)}</tspan>");

        // The card's soft shadow, as an offset shape: filters are not drawn by every viewer.
        svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y + 2}\" width=\"{BoxWidth}\" height=\"{BoxHeight}\" rx=\"8\" fill=\"{Ink}\" fill-opacity=\"0.07\"/>\n"));
        svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{BoxWidth}\" height=\"{BoxHeight}\" rx=\"8\" fill=\"#ffffff\" stroke=\"{stroke}\"/>\n"));
        svg.Append(Invariant($"  <rect x=\"{x + TileInset}\" y=\"{y + ((BoxHeight - TileSize) / 2)}\" width=\"{TileSize}\" height=\"{TileSize}\" rx=\"6\" fill=\"{fill}\"/>\n"));
        svg.Append(Invariant($"  <g transform=\"translate({x + TileInset + 10} {y + 26}) scale(0.8333)\" fill=\"none\" color=\"{stroke}\" stroke=\"{stroke}\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">{icon}</g>\n"));
        svg.Append(Invariant($"  <text x=\"{x + TextX}\" y=\"{top + (nameLine / 2) + (nameSize * 0.35):0.##}\" font-family=\"{Family(label?.FontFamily)}\" font-size=\"{nameSize}\"{FontStyle(label?.Bold, label?.Italic, " font-weight=\"600\"")} fill=\"{Ink}\">{nameText}</text>\n"));
        svg.Append(Invariant($"  <text x=\"{x + TextX}\" y=\"{top + nameHeight + 12.2:0.##}\" font-family=\"{Family(null)}\" font-size=\"12\" fill=\"{MutedInk}\">{Xml(Fit(subtitle, 12, TextWidth))}</text>\n"));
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
    /// Draws one page: its components, the connections between them and its annotations.
    /// <paramref name="includeUnplaced"/> also draws, in a row below, components placed on no page,
    /// so every component appears in at least one diagram.
    /// </summary>
    public static string Render(CascadeDocument document, Page page, bool includeUnplaced)
    {
        // A page shows the parts of its own kind: components, cloud services or pipeline stages.
        bool cloud = page.Kind == PageKind.Cloud;
        bool pipeline = page.Kind == PageKind.Pipeline;
        bool components = !cloud && !pipeline;
        Dictionary<string, (int X, int Y)> positions = cloud ? ServicePositions(document, page, includeUnplaced)
            : pipeline ? StagePositions(document, page, includeUnplaced)
            : Positions(document, page, includeUnplaced);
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

        // Annotations other than arrows sit behind the architecture, like on the canvas.
        foreach (Annotation annotation in page.Annotations.Where(a => a.Shape != AnnotationShape.Arrow))
        {
            AppendAnnotation(svg, annotation);
        }

        var labels = new List<ConnectionRoute.Label>();
        foreach (CloudConnection connection in cloud ? document.Design.Delivery.Connections : [])
        {
            if (positions.TryGetValue(connection.From, out (int X, int Y) from) && positions.TryGetValue(connection.To, out (int X, int Y) to) && connection.From != connection.To)
            {
                List<ConnectionRoute.Point> points = ConnectionRoute.Rounded(ConnectionRoute.Between(from, to, BoxWidth, BoxHeight));
                svg.Append(Invariant($"  <path d=\"{Path(points)}\" fill=\"none\" stroke=\"{Line}\" stroke-width=\"1.5\" marker-end=\"url(#arrow)\"/>\n"));
                if (connection.Label is { } purpose)
                {
                    labels.Add(new ConnectionRoute.Label(connection.Id, Fit(purpose, 12, MaxArrowLabelWidth), points));
                }
            }
        }

        foreach (PipelineStage stage in pipeline ? document.Design.Delivery.Pipeline.Stages : [])
        {
            foreach (string dependency in stage.DependsOn)
            {
                if (dependency != stage.Id && positions.TryGetValue(dependency, out (int X, int Y) from) && positions.TryGetValue(stage.Id, out (int X, int Y) to))
                {
                    svg.Append(Invariant($"  <path d=\"{Path(ConnectionRoute.Rounded(ConnectionRoute.Between(from, to, BoxWidth, BoxHeight)))}\" fill=\"none\" stroke=\"{Line}\" stroke-width=\"1.5\" marker-end=\"url(#arrow)\"/>\n"));
                }
            }
        }

        foreach (Edge edge in components ? document.Edges : [])
        {
            string source = ValidationContext.SourceNodeId(edge);
            string target = ValidationContext.TargetNodeId(edge);
            if (!positions.TryGetValue(source, out (int X, int Y) from) || !positions.TryGetValue(target, out (int X, int Y) to) || source == target)
            {
                continue;
            }

            List<ConnectionRoute.Point> points = ConnectionRoute.Rounded(ConnectionRoute.Between(from, to, BoxWidth, BoxHeight));
            string dash = edge switch
            {
                DraftEdge => " stroke-dasharray=\"2 4\"",
                PublishEdge or ConsumeEdge => " stroke-dasharray=\"6 4\"",
                _ => string.Empty,
            };
            svg.Append(Invariant($"  <path d=\"{Path(points)}\" fill=\"none\" stroke=\"{Line}\" stroke-width=\"1.5\"{dash} marker-end=\"url(#arrow)\"/>\n"));
            labels.Add(new ConnectionRoute.Label(edge.Id, PlanLabels.EdgeKind(edge), points));
        }

        foreach (CloudService service in cloud ? document.Design.Delivery.Services : [])
        {
            if (positions.TryGetValue(service.Id, out (int X, int Y) position))
            {
                AppendCard(svg, document, service, position.X, position.Y);
            }
        }

        foreach (PipelineStage stage in pipeline ? document.Design.Delivery.Pipeline.Stages : [])
        {
            if (positions.TryGetValue(stage.Id, out (int X, int Y) position))
            {
                AppendCard(svg, document, stage, position.X, position.Y);
            }
        }

        foreach (Node node in components ? document.Nodes : [])
        {
            if (positions.TryGetValue(node.Id, out (int X, int Y) position))
            {
                AppendCard(svg, document, node, position.X, position.Y);
            }
        }

        foreach (Annotation annotation in page.Annotations.Where(a => a.Shape == AnnotationShape.Arrow))
        {
            AppendAnnotation(svg, annotation);
        }

        // Labels come last: where two cards sit close together, a label stays readable above them.
        Dictionary<string, ConnectionRoute.Point> placed = ConnectionRoute.Place(labels);
        foreach (ConnectionRoute.Label label in labels)
        {
            if (placed.TryGetValue(label.Id, out ConnectionRoute.Point center))
            {
                bool draft = components && label.Text == PlanLabels.DraftLabel;
                AppendPill(svg, center, label.Text, 12, $"font-family=\"{Family(null)}\" font-weight=\"500\"{(draft ? " font-style=\"italic\"" : string.Empty)} fill=\"{Ink}\"", draft);
            }
        }

        return svg.Append("  <!--\n").Append(DiagramIcons.License.ReplaceLineEndings("\n")).Append("\n  -->\n</svg>\n").ToString();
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
            // color and 1.5 px weight, and its bends are rounded the same way.
            string marker = MarkerId(annotation.Color);
            string heads = line?.Arrowheads switch
            {
                Arrowheads.None => string.Empty,
                Arrowheads.Both => $" marker-start=\"url(#{marker})\" marker-end=\"url(#{marker})\"",
                _ => $" marker-end=\"url(#{marker})\"",
            };
            ConnectionRoute.Point[] corners = [.. points.Select(p => new ConnectionRoute.Point(Clamp(p.X), Clamp(p.Y)))];
            svg.Append(Invariant($"  <path d=\"{Path(ConnectionRoute.Rounded(corners))}\" fill=\"none\" stroke=\"{(annotation.Color is null ? Line : stroke)}\" stroke-width=\"{Width(line?.StrokeWidth, "1.5")}\" stroke-linejoin=\"round\"{Dash(line?.Stroke)}{heads}/>\n"));
            int labelSize = FontPx(line?.FontSize, 12);
            string label = Fit(annotation.Text.Replace('\n', ' ').Trim(), labelSize, MaxArrowLabelWidth);
            if (label.Length > 0)
            {
                AppendPill(svg, ConnectionRoute.Anchor(corners), label, labelSize, $"font-family=\"{Family(line?.FontFamily)}\"{FontStyle(line?.Bold, line?.Italic, " font-weight=\"500\"")} fill=\"{TextFill(line?.TextColor, Ink)}\"", draft: false);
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

    // Positions of the components on this page; with includeUnplaced, components placed on no page
    // go in a row below the rest, in document order. The first position recorded for a node wins.
    internal static Dictionary<string, (int X, int Y)> Positions(CascadeDocument document, Page page, bool includeUnplaced) => Positions(
        document.Nodes.Select(n => n.Id), page.Layout.Nodes.Select(n => (n.NodeId, n.X, n.Y)), document.Pages.SelectMany(p => p.Layout.Nodes.Select(n => n.NodeId)), includeUnplaced);

    /// <summary>Positions of the cloud services on a cloud page, by the same rules.</summary>
    internal static Dictionary<string, (int X, int Y)> ServicePositions(CascadeDocument document, Page page, bool includeUnplaced) => Positions(
        document.Design.Delivery.Services.Select(s => s.Id), (page.Layout.Services ?? []).Select(s => (s.ServiceId, s.X, s.Y)), document.Pages.SelectMany(p => (p.Layout.Services ?? []).Select(s => s.ServiceId)), includeUnplaced);

    /// <summary>Positions of the pipeline stages on a pipeline page, by the same rules.</summary>
    internal static Dictionary<string, (int X, int Y)> StagePositions(CascadeDocument document, Page page, bool includeUnplaced) => Positions(
        document.Design.Delivery.Pipeline.Stages.Select(s => s.Id), (page.Layout.Stages ?? []).Select(s => (s.StageId, s.X, s.Y)), document.Pages.SelectMany(p => (p.Layout.Stages ?? []).Select(s => s.StageId)), includeUnplaced);

    private static Dictionary<string, (int X, int Y)> Positions(IEnumerable<string> ids, IEnumerable<(string Id, int X, int Y)> placed, IEnumerable<string> placedAnywhere, bool includeUnplaced)
    {
        var known = new Dictionary<string, (int X, int Y)>(StringComparer.Ordinal);
        foreach ((string id, int x, int y) in placed)
        {
            known.TryAdd(id, (Math.Clamp(x, -MaxCoordinate, MaxCoordinate), Math.Clamp(y, -MaxCoordinate, MaxCoordinate)));
        }

        var elsewhere = new HashSet<string>(placedAnywhere, StringComparer.Ordinal);
        var positions = new Dictionary<string, (int X, int Y)>(StringComparer.Ordinal);
        int nextX = known.Count == 0 ? 0 : known.Values.Min(p => p.X);
        int rowY = known.Count == 0 ? 0 : known.Values.Max(p => p.Y) + BoxHeight + (2 * Padding);
        foreach (string id in ids)
        {
            if (positions.ContainsKey(id))
            {
                continue;
            }

            if (known.TryGetValue(id, out (int X, int Y) position))
            {
                positions[id] = position;
            }
            else if (includeUnplaced && !elsewhere.Contains(id))
            {
                positions[id] = (nextX, rowY);
                nextX += BoxWidth + Padding;
            }
        }

        return positions;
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
