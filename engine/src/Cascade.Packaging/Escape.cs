using System.Text;

namespace Cascade.Packaging;

/// <summary>
/// Escapes free text (display names and descriptions) for the text formats the plan package and
/// its references write. Identifiers and schema-constrained values need no escaping.
/// </summary>
internal static class Escape
{
    /// <summary>
    /// Body of a double-quoted string (without the quotes): backslash, quote and control characters
    /// escaped. The escapes are valid in both C-family and JSON string literals.
    /// </summary>
    public static string QuotedBody(string text)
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
    public static string YamlString(string text) => $"\"{QuotedBody(text)}\"";

    /// <summary>
    /// Markdown inline text: characters with inline meaning are backslash-escaped (including <c>&amp;</c>,
    /// which would otherwise start an HTML entity, and <c>~</c>, GitHub's strikethrough); line breaks
    /// become spaces, so the text can never start a heading, list or quote of its own.
    /// </summary>
    public static string Markdown(string text)
    {
        var builder = new StringBuilder(text.Length + 8);
        foreach (char c in MarkdownLine(text))
        {
            if (c is '\\' or '`' or '*' or '_' or '[' or ']' or '<' or '>' or '#' or '|' or '!' or '&' or '~')
            {
                builder.Append('\\');
            }

            builder.Append(c);
        }

        return builder.ToString();
    }

    /// <summary>
    /// Text for a single comment line (YAML <c>#</c>, Bicep <c>//</c>): every control character and
    /// Unicode line or paragraph separator becomes a space. YAML 1.1 parsers (libyaml, go-yaml) treat
    /// U+0085, U+2028 and U+2029 as line breaks, so replacing only CR and LF would let designer text
    /// end the comment and continue as document content.
    /// </summary>
    public static string CommentLine(string text)
    {
        var builder = new StringBuilder(text.Length);
        for (int i = 0; i < text.Length; i++)
        {
            char c = text[i];
            if (c == '\r' && i + 1 < text.Length && text[i + 1] == '\n')
            {
                continue;
            }

            builder.Append(char.IsControl(c) || c is '\u2028' or '\u2029' ? ' ' : c);
        }

        return builder.ToString().Trim();
    }

    // CommonMark ends a line only at CR or LF, so these are the breaks that could start a block.
    private static string MarkdownLine(string text) =>
        text.Replace("\r\n", " ", StringComparison.Ordinal).Replace('\n', ' ').Replace('\r', ' ').Trim();
}
