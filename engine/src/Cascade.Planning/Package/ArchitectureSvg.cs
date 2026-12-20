using System.Text;
using Cascade.Planning.Labels;
using static System.FormattableString;

namespace Cascade.Planning.Package;

/// <summary>
/// Draws the component layout as a static SVG: boxes at the canvas positions and straight connection
/// lines. Only integer coordinates are written, so the output does not depend on number formatting.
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

    public static string Render(CascadeDocument document)
    {
        Dictionary<string, (int X, int Y)> positions = Positions(document);
        int minX = positions.Values.Min(p => p.X) - Padding;
        int minY = positions.Values.Min(p => p.Y) - Padding;
        int width = positions.Values.Max(p => p.X) + BoxWidth + Padding - minX;
        int height = positions.Values.Max(p => p.Y) + BoxHeight + Padding - minY;

        int displayWidth = Math.Min(width, MaxDisplayWidth);
        int displayHeight = (int)Math.Max(1, (long)height * displayWidth / width);

        var svg = new StringBuilder();
        svg.Append(Invariant($"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"{minX} {minY} {width} {height}\" width=\"{displayWidth}\" height=\"{displayHeight}\" role=\"img\" aria-label=\"{Xml(document.Name)} architecture\">\n"));
        svg.Append("  <title>").Append(Xml(document.Name)).Append(" architecture</title>\n");
        svg.Append("  <defs><marker id=\"arrow\" viewBox=\"0 0 10 10\" refX=\"10\" refY=\"5\" markerWidth=\"8\" markerHeight=\"8\" orient=\"auto-start-reverse\"><path d=\"M0 0L10 5L0 10z\" fill=\"#3f4a44\"/></marker></defs>\n");
        svg.Append(Invariant($"  <rect x=\"{minX}\" y=\"{minY}\" width=\"{width}\" height=\"{height}\" fill=\"#ffffff\"/>\n"));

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
            string dash = edge is DraftEdge ? " stroke-dasharray=\"6 4\"" : string.Empty;
            svg.Append(Invariant($"  <line x1=\"{x1}\" y1=\"{y1}\" x2=\"{x2}\" y2=\"{y2}\" stroke=\"#3f4a44\" stroke-width=\"1.5\"{dash} marker-end=\"url(#arrow)\"/>\n"));
            svg.Append(Invariant($"  <text x=\"{(x1 + x2) / 2}\" y=\"{((y1 + y2) / 2) - 6}\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#3f4a44\" text-anchor=\"middle\">{Xml(PlanLabels.EdgeKind(edge))}</text>\n"));
        }

        foreach (Node node in document.Nodes)
        {
            (int x, int y) = positions[node.Id];
            svg.Append(Invariant($"  <rect x=\"{x}\" y=\"{y}\" width=\"{BoxWidth}\" height=\"{BoxHeight}\" rx=\"10\" fill=\"#f4f7f4\" stroke=\"#1f5137\" stroke-width=\"1.5\"/>\n"));
            svg.Append(Invariant($"  <text x=\"{x + 16}\" y=\"{y + 27}\" font-family=\"sans-serif\" font-size=\"15\" font-weight=\"600\" fill=\"#14261c\">{Xml(Truncate(node.Name))}</text>\n"));
            svg.Append(Invariant($"  <text x=\"{x + 16}\" y=\"{y + 47}\" font-family=\"sans-serif\" font-size=\"12\" fill=\"#4d5a52\">{Xml(PlanLabels.NodeKind(node))}</text>\n"));
        }

        return svg.Append("</svg>\n").ToString();
    }

    // Canvas positions where the layout has them; components without one go in a row below the rest,
    // in document order. The first position recorded for a node wins.
    private static Dictionary<string, (int X, int Y)> Positions(CascadeDocument document)
    {
        var known = new Dictionary<string, (int X, int Y)>(StringComparer.Ordinal);
        foreach (NodePosition position in document.Layout.Nodes)
        {
            known.TryAdd(position.NodeId, (Math.Clamp(position.X, -MaxCoordinate, MaxCoordinate), Math.Clamp(position.Y, -MaxCoordinate, MaxCoordinate)));
        }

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
            else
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

    private static string Truncate(string text)
    {
        Rune[] runes = [.. text.EnumerateRunes()];
        return runes.Length <= MaxLabelRunes ? text : string.Concat(runes.Take(MaxLabelRunes - 1).Select(r => r.ToString())) + "…";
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
