using Cascade.Planning.Labels;

namespace Cascade.Planning.Package;

/// <summary>How a line between two parts is drawn.</summary>
internal enum PageLineStyle
{
    /// <summary>A solid line.</summary>
    Plain,

    /// <summary>A dashed line: a message is published or consumed.</summary>
    Message,

    /// <summary>A dotted line: what the connection means is not decided.</summary>
    Undecided,
}

/// <summary>A line between two parts of a design, drawn on every page that holds both.</summary>
/// <param name="Id">A key that no other line of the document has.</param>
/// <param name="From">The part it starts at.</param>
/// <param name="To">The part its arrow points to.</param>
/// <param name="Label">What it says, or null for none.</param>
/// <param name="Style">How it is drawn.</param>
internal sealed record PageLine(string Id, PartKey From, PartKey To, string? Label, PageLineStyle Style);

/// <summary>Every line of a design, in the order diagrams draw them.</summary>
internal static class PageLines
{
    /// <summary>The label between a component and the cloud service it runs on.</summary>
    public const string RunsOn = "Runs on";

    public static IEnumerable<PageLine> Of(CascadeDocument document)
    {
        Delivery delivery = document.Design.Delivery;
        foreach (Edge edge in document.Edges)
        {
            PageLineStyle style = edge switch
            {
                DraftEdge => PageLineStyle.Undecided,
                PublishEdge or ConsumeEdge => PageLineStyle.Message,
                _ => PageLineStyle.Plain,
            };
            yield return new PageLine($"edge:{edge.Id}", new PartKey(PageParts.Components, ValidationContext.SourceNodeId(edge)), new PartKey(PageParts.Components, ValidationContext.TargetNodeId(edge)), PlanLabels.EdgeKind(edge), style);
        }

        foreach (CloudConnection connection in delivery.Connections)
        {
            yield return new PageLine($"link:{connection.Id}", new PartKey(PageParts.Services, connection.From), new PartKey(PageParts.Services, connection.To), connection.Label, PageLineStyle.Plain);
        }

        foreach (CloudService service in delivery.Services)
        {
            foreach (string nodeId in service.NodeIds)
            {
                yield return new PageLine($"runs:{service.Id}:{nodeId}", new PartKey(PageParts.Components, nodeId), PartKey.Of(service), RunsOn, PageLineStyle.Plain);
            }
        }

        foreach (PipelineStage stage in delivery.Pipeline.Stages)
        {
            foreach (string dependency in stage.DependsOn)
            {
                yield return new PageLine($"waits:{stage.Id}:{dependency}", new PartKey(PageParts.Stages, dependency), PartKey.Of(stage), null, PageLineStyle.Plain);
            }
        }
    }
}
