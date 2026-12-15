using Cascade.Generation.Dotnet;
using Cascade.Generation.Ir;
using Cascade.Generation.Templating;
using Scriban.Runtime;

namespace Cascade.Generation.Adapters;

/// <summary>What adapters share while rendering one solution: the IR, its template model and a renderer.</summary>
internal sealed class RenderContext(SolutionIr solution, ScriptModel model)
{
    private readonly TemplateRenderer _renderer = new();
    private readonly List<EmittedFile> _files = [];

    public SolutionIr Solution { get; } = solution;

    public ScriptModel Model { get; } = model;

    public IReadOnlyList<EmittedFile> Files => _files;

    /// <summary>Renders an embedded template to <paramref name="path"/>.</summary>
    public void Render(string templateId, string path, ScriptObject root, params string[] nodeIds) =>
        _files.Add(new EmittedFile(path, _renderer.RenderEmbedded(templateId, root), templateId, nodeIds));

    /// <summary>Renders an embedded template to text, for inclusion in another template's model.</summary>
    public string RenderText(string templateId, ScriptObject root) => _renderer.RenderEmbedded(templateId, root).TrimEnd('\n');

    /// <summary>Adds a file written by code rather than a template.</summary>
    public void Add(string path, string content, params string[] nodeIds) =>
        _files.Add(new EmittedFile(path, content, string.Empty, nodeIds));
}
