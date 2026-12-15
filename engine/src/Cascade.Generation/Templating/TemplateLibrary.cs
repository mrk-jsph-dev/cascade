using System.Collections.Concurrent;

namespace Cascade.Generation.Templating;

/// <summary>
/// Templates embedded in this assembly, addressed by their path below Templates/ (for example
/// <c>component/Program.cs.sbn</c>). Texts are read once and cached.
/// </summary>
internal static class TemplateLibrary
{
    private static readonly ConcurrentDictionary<string, string> Texts = new(StringComparer.Ordinal);

    /// <summary>Returns a template's source.</summary>
    /// <exception cref="TemplateException">No template has this id.</exception>
    public static string Get(string id) => Texts.GetOrAdd(id, Load);

    private static string Load(string id)
    {
        using Stream stream = typeof(TemplateLibrary).Assembly.GetManifestResourceStream(id)
            ?? throw new TemplateException(id, "no embedded template has this id");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
