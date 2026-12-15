using System.Text.Json;
using Cascade.Generation.Naming;
using Scriban.Runtime;

namespace Cascade.Generation.Templating;

/// <summary>
/// Escaping functions templates apply to free text with the pipe syntax, for example
/// <c>{{ project.title | xml }}</c>. Identifiers never need them: the IR already constrains those.
/// </summary>
internal static class TemplateFunctions
{
    /// <summary>
    /// Creates the function table pushed below every template model. The typed CreateFunc factories
    /// bind the delegates without reflection, so the table survives IL trimming.
    /// </summary>
    public static ScriptObject Create()
    {
        var functions = new ScriptObject();
        functions["xml"] = DelegateCustomFunction.CreateFunc<string, string>(Escape.Xml);
        functions["cs"] = DelegateCustomFunction.CreateFunc<string, string>(Escape.CSharpString);
        functions["yaml"] = DelegateCustomFunction.CreateFunc<string, string>(Escape.YamlString);
        functions["yaml_comment"] = DelegateCustomFunction.CreateFunc<string, string>(text => Escape.Xml(text).Replace("#", string.Empty, StringComparison.Ordinal));
        functions["md"] = DelegateCustomFunction.CreateFunc<string, string>(Escape.Markdown);
        functions["md_block"] = DelegateCustomFunction.CreateFunc<string, string>(Escape.MarkdownBlock);
        functions["json"] = DelegateCustomFunction.CreateFunc<string, string>(text => JsonSerializer.Serialize(text, TemplateJsonContext.Default.String));
        return functions;
    }
}
