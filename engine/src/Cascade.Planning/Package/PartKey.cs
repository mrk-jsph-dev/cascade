namespace Cascade.Planning.Package;

/// <summary>Names one part of a design. A service often has the id of the component it runs, so an id alone does not.</summary>
internal readonly record struct PartKey(PageParts Kind, string Id)
{
    public static PartKey Of(Node node) => new(PageParts.Components, node.Id);

    public static PartKey Of(CloudService service) => new(PageParts.Services, service.Id);

    public static PartKey Of(PipelineStage stage) => new(PageParts.Stages, stage.Id);
}
