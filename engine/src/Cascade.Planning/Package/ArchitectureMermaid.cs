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
    /// One flowchart for <paramref name="page"/>. A box's id is its component's reference in the plan
    /// (C1, C2, … in document order), so a component has the same id in every chart. Every label is
    /// quoted and escaped by <see cref="Label"/>.
    /// </summary>
    public static string Render(CascadeDocument document, Page page, bool includeUnplaced)
    {
        if (page.Kind == PageKind.Cloud)
        {
            return RenderCloud(document, page, includeUnplaced);
        }

        if (page.Kind == PageKind.Pipeline)
        {
            return RenderPipeline(document, page, includeUnplaced);
        }

        Dictionary<string, (int X, int Y)> positions = ArchitectureSvg.Positions(document, page, includeUnplaced);
        var ids = new Dictionary<string, string>(StringComparer.Ordinal);
        var chart = new StringBuilder("flowchart LR\n");
        for (int i = 0; i < document.Nodes.Count; i++)
        {
            Node node = document.Nodes[i];
            if (!positions.ContainsKey(node.Id))
            {
                continue;
            }

            string id = Invariant($"C{i + 1}");
            ids[node.Id] = id;
            string kind = node is CustomNode { Spec.Label: { Length: > 0 } label } ? label : PlanLabels.NodeKind(node);
            chart.Append(CultureInfo.InvariantCulture, $"  {id}[\"{Label(node.Name)}<br/>{Label(kind)}\"]\n");
        }

        foreach (Edge edge in document.Edges)
        {
            string source = ValidationContext.SourceNodeId(edge);
            string target = ValidationContext.TargetNodeId(edge);
            if (source == target || !ids.TryGetValue(source, out string? from) || !ids.TryGetValue(target, out string? to))
            {
                continue;
            }

            // Dotted where the image's line is dashed or dotted: messages, and connections not decided yet.
            string arrow = edge is DraftEdge or PublishEdge or ConsumeEdge ? "-.->" : "-->";
            chart.Append(CultureInfo.InvariantCulture, $"  {from} {arrow}|\"{Label(PlanLabels.EdgeKind(edge))}\"| {to}\n");
        }

        return chart.ToString();
    }

    private static string RenderCloud(CascadeDocument document, Page page, bool includeUnplaced)
    {
        Dictionary<string, (int X, int Y)> positions = ArchitectureSvg.ServicePositions(document, page, includeUnplaced);
        var ids = new Dictionary<string, string>(StringComparer.Ordinal);
        var chart = new StringBuilder("flowchart LR\n");
        Delivery delivery = document.Design.Delivery;
        for (int i = 0; i < delivery.Services.Count; i++)
        {
            CloudService service = delivery.Services[i];
            if (positions.ContainsKey(service.Id))
            {
                ids[service.Id] = Invariant($"S{i + 1}");
                chart.Append(CultureInfo.InvariantCulture, $"  S{i + 1}[\"{Label(CloudDesign.Name(document, service))}<br/>{Label(CloudDesign.Subtitle(document, service))}\"]\n");
            }
        }

        foreach (CloudConnection connection in delivery.Connections)
        {
            if (connection.From != connection.To && ids.TryGetValue(connection.From, out string? from) && ids.TryGetValue(connection.To, out string? to))
            {
                string label = connection.Label is { } purpose ? $"|\"{Label(purpose)}\"|" : string.Empty;
                chart.Append(CultureInfo.InvariantCulture, $"  {from} -->{label} {to}\n");
            }
        }

        return chart.ToString();
    }

    // Stages have no reference letter in the plan, so a box's id only has to be unique in the chart.
    private static string RenderPipeline(CascadeDocument document, Page page, bool includeUnplaced)
    {
        Dictionary<string, (int X, int Y)> positions = ArchitectureSvg.StagePositions(document, page, includeUnplaced);
        IReadOnlyList<PipelineStage> stages = document.Design.Delivery.Pipeline.Stages;
        var ids = new Dictionary<string, string>(StringComparer.Ordinal);
        var chart = new StringBuilder("flowchart LR\n");
        for (int i = 0; i < stages.Count; i++)
        {
            if (positions.ContainsKey(stages[i].Id))
            {
                ids[stages[i].Id] = Invariant($"stage{i + 1}");
                chart.Append(CultureInfo.InvariantCulture, $"  stage{i + 1}[\"{Label(stages[i].Name)}<br/>{Label(StageCard.Subtitle(document, stages[i]))}\"]\n");
            }
        }

        foreach (PipelineStage stage in stages)
        {
            foreach (string dependency in stage.DependsOn)
            {
                if (dependency != stage.Id && ids.TryGetValue(dependency, out string? from) && ids.TryGetValue(stage.Id, out string? to))
                {
                    chart.Append(CultureInfo.InvariantCulture, $"  {from} --> {to}\n");
                }
            }
        }

        return chart.ToString();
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
