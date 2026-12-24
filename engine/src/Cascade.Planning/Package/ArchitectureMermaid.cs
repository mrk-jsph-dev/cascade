using System.Globalization;
using System.Text;
using Cascade.Planning.Labels;
using static System.FormattableString;

namespace Cascade.Planning.Package;

/// <summary>
/// The architecture as Mermaid flowcharts, one per diagram page, so the structure can be read and
/// diffed as text. A page shows the same components and connections as its SVG; group frames and
/// annotations are visual only and stay in the SVG.
/// </summary>
internal static class ArchitectureMermaid
{
    /// <summary>
    /// One flowchart for <paramref name="page"/>. Mermaid node ids are generated (n1, n2, … in
    /// document order) because document ids may contain sequences Mermaid reads as arrows; a comment
    /// maps each to its document id. Every label is quoted and escaped by <see cref="Label"/>.
    /// </summary>
    public static string Render(CascadeDocument document, Page page, bool includeUnplaced)
    {
        Dictionary<string, (int X, int Y)> positions = ArchitectureSvg.Positions(document, page, includeUnplaced);
        var ids = new Dictionary<string, string>(StringComparer.Ordinal);
        var chart = new StringBuilder("flowchart LR\n");
        foreach (Node node in document.Nodes.Where(n => positions.ContainsKey(n.Id)))
        {
            string id = Invariant($"n{ids.Count + 1}");
            ids[node.Id] = id;
            chart.Append(CultureInfo.InvariantCulture, $"  %% {id} = {CommentId(node.Id)}\n");
            chart.Append(CultureInfo.InvariantCulture, $"  {id}[\"{Label(node.Name)}<br/>{Label(PlanLabels.NodeKind(node))}\"]\n");
        }

        foreach (Edge edge in document.Edges)
        {
            string source = ValidationContext.SourceNodeId(edge);
            string target = ValidationContext.TargetNodeId(edge);
            if (source == target || !ids.TryGetValue(source, out string? from) || !ids.TryGetValue(target, out string? to))
            {
                continue;
            }

            // Dotted like the dashed SVG line: a draft or "uses" connection carries no simulated behavior.
            string arrow = edge is DraftEdge or UsesEdge ? "-.->" : "-->";
            chart.Append(CultureInfo.InvariantCulture, $"  {from} {arrow}|\"{Label(PlanLabels.EdgeKind(edge))}\"| {to}\n");
        }

        return chart.ToString();
    }

    // Document ids are letters, digits, hyphens and underscores; anything else is dropped so a
    // comment can only ever hold an id.
    private static string CommentId(string id) => new([.. id.Where(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_')]);

    /// <summary>
    /// Text for a quoted Mermaid label. Letters, digits, spaces and plain punctuation stay as they
    /// are; every other character becomes a Mermaid entity code (#NN;), so designer text cannot
    /// close the quotes, start a directive (%%), add markup or end the surrounding code fence.
    /// </summary>
    public static string Label(string text)
    {
        var label = new StringBuilder(text.Length);
        foreach (Rune rune in text.EnumerateRunes())
        {
            bool plain = Rune.IsLetterOrDigit(rune) || (rune.IsAscii && " .,:;!?()/'+=@*_-".Contains((char)rune.Value, StringComparison.Ordinal));
            if (plain)
            {
                label.Append(rune.ToString());
            }
            else
            {
                label.Append(CultureInfo.InvariantCulture, $"#{rune.Value};");
            }
        }

        return label.ToString();
    }
}
