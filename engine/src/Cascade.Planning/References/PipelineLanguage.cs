using Cascade.Catalog;
using Cascade.Catalog.Data;
using Cascade.Catalog.Resolution;

namespace Cascade.Planning.References;

/// <summary>Which language each ready-made pipeline step is for, and how that matches the components.</summary>
internal static class PipelineLanguage
{
    private const string Dotnet = "dotnet";

    /// <summary>The language key of a step that sets up, builds, tests or audits code; null for every other step.</summary>
    public static string? Of(PipelineStep step) => step.Action switch
    {
        PipelineAction.SetupDotnet or PipelineAction.DotnetBuild or PipelineAction.DotnetTest or PipelineAction.DependencyAudit => Dotnet,
        _ when NeedsTool(step.Action) && step.Tool is { } tool => Of(tool),
        _ => null,
    };

    /// <summary>The language key a build tool is for.</summary>
    public static string Of(PipelineTool tool) => tool switch
    {
        PipelineTool.Npm or PipelineTool.Pnpm => "node",
        PipelineTool.Pip or PipelineTool.Uv => "python",
        PipelineTool.Maven or PipelineTool.Gradle => "java",
        _ => throw new ArgumentOutOfRangeException(nameof(tool)),
    };

    /// <summary>Whether the action runs a build tool the step has to name.</summary>
    public static bool NeedsTool(PipelineAction action) =>
        action is PipelineAction.SetupRuntime or PipelineAction.Build or PipelineAction.Test or PipelineAction.Audit;

    /// <summary>The language's display name.</summary>
    public static string Label(string language) => CatalogSet.Embedded.Dependencies.FindLanguage(language)?.Label ?? language;

    /// <summary>Languages the pipeline has ready-made steps for, in catalog order.</summary>
    public static IReadOnlyList<string> InPipeline(CascadeDocument document)
    {
        var used = document.Design.Delivery.Pipeline.Stages.SelectMany(s => s.Steps).Select(Of).OfType<string>().ToHashSet(StringComparer.Ordinal);
        return [.. CatalogSet.Embedded.Dependencies.Languages.Select(l => l.Id).Where(used.Contains)];
    }

    /// <summary>
    /// Whether every service, worker and gateway has a known language and none is <paramref name="language"/>.
    /// False when a language is still open, because the component may turn out to use it.
    /// </summary>
    public static bool NothingUses(CascadeDocument document, string language)
    {
        Node[] code = [.. document.Nodes.Where(n => ProfileResolver.KindOf(n) is not null)];
        return code.Length > 0 && code.All(n => LanguageOf(document, n) is { } known && known != language);
    }

    /// <summary>Components with a known language that no ready-made step is for; none when the pipeline has no such steps.</summary>
    public static IReadOnlyList<Node> Uncovered(CascadeDocument document)
    {
        IReadOnlyList<string> covered = InPipeline(document);
        return covered.Count == 0 ? [] : [.. document.Nodes.Where(n => LanguageOf(document, n) is { } known && !covered.Contains(known, StringComparer.Ordinal))];
    }

    /// <summary>The runtimes the components record for <paramref name="language"/>, newest first, each with its components.</summary>
    public static IReadOnlyList<(RuntimeEntry Runtime, IReadOnlyList<Node> Nodes)> Recorded(CascadeDocument document, string language) =>
    [
        .. document.Nodes
            .Select(n => (Node: n, Runtime: ComponentLanguage.RecordedRuntime(document, n, CatalogSet.Embedded.Dependencies)))
            .Where(p => ProfileResolver.KindOf(p.Node) is not null && p.Runtime?.Language == language)
            .GroupBy(p => p.Runtime!.Id, StringComparer.Ordinal)
            .Select(g => (g.First().Runtime!, (IReadOnlyList<Node>)[.. g.Select(p => p.Node)]))
            .OrderByDescending(p => Number(p.Item1)),
    ];

    /// <summary>The runtime a setup step installs: the newest one the design records, or the one the catalog recommends.</summary>
    public static RuntimeEntry SetupRuntime(CascadeDocument document, string language) =>
        Recorded(document, language) is [var (newest, _), ..] ? newest : CatalogSet.Embedded.Dependencies.RecommendedRuntime(language);

    private static string? LanguageOf(CascadeDocument document, Node node) => ComponentLanguage.Of(document, node, CatalogSet.Embedded);

    // "26" and "3.15" as versions, so that 3.15 is newer than 3.9.
    private static Version Number(RuntimeEntry runtime) =>
        runtime.SetupVersion is { } text && Version.TryParse(text.Contains('.', StringComparison.Ordinal) ? text : text + ".0", out Version? version) ? version : new Version(0, 0);
}
