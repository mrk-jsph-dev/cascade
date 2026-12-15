using Scriban;
using Scriban.Runtime;

namespace Cascade.Generation.Templating;

/// <summary>
/// Parses and renders Scriban templates that ship embedded in the engine.
/// </summary>
/// <remarks>
/// <para>
/// Models are passed as explicitly constructed <see cref="ScriptObject"/> trees. Scriban never
/// imports CLR members by reflection, so rendering stays correct after IL trimming, and a template
/// can only read values that were deliberately placed in its model.
/// </para>
/// <para>
/// Rendering runs with <c>StrictVariables</c> (referencing an undefined variable throws instead of
/// rendering empty), relaxed member access disabled, and loop and recursion limits that bound the
/// cost of any template. Parsed templates are cached by id. Instances are not thread-safe;
/// the engine renders on a single thread.
/// </para>
/// </remarks>
public sealed class TemplateRenderer
{
    private readonly Dictionary<string, Template> _cache = new(StringComparer.Ordinal);
    private readonly ScriptObject _functions = TemplateFunctions.Create();

    /// <summary>Renders a template, parsing and caching it on first use.</summary>
    /// <param name="templateId">Cache key and name reported in parse errors.</param>
    /// <param name="templateText">Scriban source.</param>
    /// <param name="model">Root object exposed to the template as globals.</param>
    /// <returns>Rendered text with LF line endings.</returns>
    /// <exception cref="TemplateException">The template has syntax errors.</exception>
    public string Render(string templateId, string templateText, ScriptObject model)
    {
        ArgumentNullException.ThrowIfNull(model);
        if (!_cache.TryGetValue(templateId, out Template? template))
        {
            template = Template.Parse(templateText, templateId);
            if (template.HasErrors)
            {
                throw new TemplateException(templateId, string.Join("; ", template.Messages));
            }

            _cache[templateId] = template;
        }

        var context = new TemplateContext
        {
            StrictVariables = true,
            EnableRelaxedMemberAccess = false,
            LoopLimit = 10_000,
            RecursiveLimit = 32,
            NewLine = "\n",
        };
        context.PushGlobal(_functions);
        context.PushGlobal(model);
        return template.Render(context);
    }

    /// <summary>Renders an embedded template by id.</summary>
    internal string RenderEmbedded(string templateId, ScriptObject model) =>
        Render(templateId, TemplateLibrary.Get(templateId), model);
}
