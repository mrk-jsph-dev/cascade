using Cascade.Catalog;
using Cascade.Catalog.Resolution;

namespace Cascade.Planning.References;

/// <summary>Which pipeline step presets are for .NET, and which components they cannot build.</summary>
internal static class PipelineLanguage
{
    private const string Dotnet = "dotnet";

    /// <summary>Whether a preset runs the .NET SDK, the package audit included.</summary>
    public static bool IsDotnetStep(PipelineAction action) =>
        action is PipelineAction.SetupDotnet or PipelineAction.DotnetBuild or PipelineAction.DotnetTest or PipelineAction.DependencyAudit;

    /// <summary>Whether the component has a known language other than .NET.</summary>
    public static bool IsKnownOther(CascadeDocument document, Node node) =>
        ComponentLanguage.Of(document, node, CatalogSet.Embedded) is { } language && language != Dotnet;

    /// <summary>
    /// Whether every service, worker and gateway has a known language and none is .NET. False when a
    /// language is still open, because the component may turn out to be .NET.
    /// </summary>
    public static bool NothingUsesDotnet(CascadeDocument document)
    {
        Node[] code = [.. document.Nodes.Where(n => ProfileResolver.KindOf(n) is not null)];
        return code.Length > 0 && code.All(n => IsKnownOther(document, n));
    }
}
