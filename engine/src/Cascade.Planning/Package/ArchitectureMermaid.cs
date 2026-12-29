using System.Globalization;
using System.Text;
using Cascade.Planning.Labels;
using static System.FormattableString;

namespace Cascade.Planning.Package;

/// <summary>
/// The architecture as Mermaid flowcharts, one per diagram page, so the structure can be read and
/// diffed as text. A page shows the same parts and connections as its SVG; group frames and
/// annotations are visual only and stay in the SVG.
/// </summary>
internal static class ArchitectureMermaid
{
    /// <summary>
    /// One flowchart for <paramref name="page"/>. A box's id is its reference in the plan: C1, C2, …
    /// for components and S1, S2, … for cloud services, in document order, so a part has the same id
    /// in every chart. Stages have no reference letter in the plan, so theirs only has to be unique in
    /// the chart. Every label is quoted and escaped by <see cref="Label"/>.
    /// </summary>
    public static string Render(CascadeDocument document, Page page, PageParts unplaced)
    {
        Dictionary<PartKey, CardBox> boxes = PageContent.Boxes(document, page, unplaced);
        var ids = new Dictionary<PartKey, string>();
        var chart = new StringBuilder("flowchart LR\n");
        for (int i = 0; i < document.Nodes.Count; i++)
        {
            Node node = document.Nodes[i];
            Box(PartKey.Of(node), Invariant($"C{i + 1}"), node.Name, node is CustomNode { Spec.Label: { Length: > 0 } label } ? label : PlanLabels.NodeKind(node));
        }

        Delivery delivery = document.Design.Delivery;
        for (int i = 0; i < delivery.Services.Count; i++)
        {
            CloudService service = delivery.Services[i];
            Box(PartKey.Of(service), Invariant($"S{i + 1}"), CloudDesign.Name(document, service), CloudDesign.Subtitle(document, service));
        }

        for (int i = 0; i < delivery.Pipeline.Stages.Count; i++)
        {
            PipelineStage stage = delivery.Pipeline.Stages[i];
            Box(PartKey.Of(stage), Invariant($"stage{i + 1}"), stage.Name, StageCard.Subtitle(document, stage));
        }

        foreach (PageLine line in PageLines.Of(document))
        {
            if (line.From != line.To && ids.TryGetValue(line.From, out string? from) && ids.TryGetValue(line.To, out string? to))
            {
                // Dotted where the image's line is dashed or dotted: messages, and connections not decided yet.
                string arrow = line.Style == PageLineStyle.Plain ? "-->" : "-.->";
                string label = line.Label is { } text ? $"|\"{Label(text)}\"|" : string.Empty;
                chart.Append(CultureInfo.InvariantCulture, $"  {from} {arrow}{label} {to}\n");
            }
        }

        return chart.ToString();

        void Box(PartKey part, string reference, string name, string subtitle)
        {
            if (boxes.ContainsKey(part))
            {
                ids[part] = reference;
                chart.Append(CultureInfo.InvariantCulture, $"  {reference}[\"{Label(name)}<br/>{Label(subtitle)}\"]\n");
            }
        }
    }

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
