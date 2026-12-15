using System.Text;

namespace Cascade.Generation.Naming;

/// <summary>
/// Escapes free text (display names and descriptions) for the file formats templates write.
/// Templates call these as functions; identifiers and schema-constrained values need no escaping.
/// </summary>
internal static class Escape
{
    /// <summary>XML documentation comments: &amp;, &lt; and &gt; become entities; line breaks become spaces.</summary>
    public static string Xml(string text) => OneLine(text)
        .Replace("&", "&amp;", StringComparison.Ordinal)
        .Replace("<", "&lt;", StringComparison.Ordinal)
        .Replace(">", "&gt;", StringComparison.Ordinal);

    /// <summary>Body of a C# regular string literal (without the quotes).</summary>
    public static string CSharpString(string text)
    {
        var builder = new StringBuilder(text.Length + 8);
        foreach (char c in text)
        {
            builder.Append(c switch
            {
                '\\' => @"\\",
                '"' => "\\\"",
                '\n' => @"\n",
                '\r' => @"\r",
                '\t' => @"\t",
                _ when char.IsControl(c) => $"\\u{(int)c:x4}",
                _ => c.ToString(),
            });
        }

        return builder.ToString();
    }

    /// <summary>A double-quoted YAML scalar, quotes included. JSON string escapes are valid in YAML double quotes.</summary>
    public static string YamlString(string text) => $"\"{CSharpString(text)}\"";

    /// <summary>Markdown inline text: characters with inline meaning are backslash-escaped; line breaks become spaces.</summary>
    public static string Markdown(string text)
    {
        var builder = new StringBuilder(text.Length + 8);
        foreach (char c in OneLine(text))
        {
            if (c is '\\' or '`' or '*' or '_' or '[' or ']' or '<' or '>' or '#' or '|' or '!')
            {
                builder.Append('\\');
            }

            builder.Append(c);
        }

        return builder.ToString();
    }

    /// <summary>Multi-paragraph Markdown: each line escaped, blank lines kept.</summary>
    public static string MarkdownBlock(string text) =>
        string.Join('\n', text.Replace("\r\n", "\n", StringComparison.Ordinal).Split('\n').Select(Markdown));

    private static string OneLine(string text) =>
        text.Replace("\r\n", " ", StringComparison.Ordinal).Replace('\n', ' ').Replace('\r', ' ').Trim();
}
