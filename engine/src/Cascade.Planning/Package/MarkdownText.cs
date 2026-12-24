using Cascade.Packaging;

namespace Cascade.Planning.Package;

/// <summary>Builds Markdown from document text. All free text is escaped so it cannot form links, HTML or structure.</summary>
internal sealed partial class MarkdownText
{
    private readonly System.Text.StringBuilder _text = new();

    /// <summary>Inline free text: characters with Markdown meaning are escaped; line breaks become spaces.</summary>
    public static string Text(string value) => Escape.Markdown(value);

    /// <summary>
    /// Free text that is a paragraph of its own. Besides the inline escapes, a list marker at the
    /// start ("1.", "2)", "-" or "+") is escaped: those characters have a meaning only there.
    /// </summary>
    public static string Block(string value) => ListMarker().Replace(Escape.Markdown(value.TrimStart()), @"$1\$2");

    /// <summary>
    /// Designer text as a quoted inline string: escaped like <see cref="Text"/> and wrapped in curly
    /// quotes. Curly quotes inside it become straight ones, so the text cannot close the quotation
    /// and continue as if it were the surrounding sentence.
    /// </summary>
    public static string Quoted(string value) =>
        $"\u201C{Escape.Markdown(value.Replace('\u201C', '"').Replace('\u201D', '"'))}\u201D";

    /// <summary>An identifier as inline code. Backticks and control characters are dropped so the span cannot be closed early.</summary>
    public static string Id(string id) => $"`{new string([.. id.Where(c => c != '`' && !char.IsControl(c))])}`";

    public MarkdownText Line(string line = "")
    {
        _text.Append(line).Append('\n');
        return this;
    }

    public MarkdownText Heading(int level, string text) => Line($"{new string('#', level)} {text}").Line();

    public MarkdownText Bullet(string text) => Line($"- {text}");

    public MarkdownText Paragraph(string text) => Line(text).Line();

    /// <summary>A bullet list of free-text items, or a placeholder line when there are none.</summary>
    public MarkdownText Items(IEnumerable<string> items, string empty)
    {
        bool any = false;
        foreach (string item in items)
        {
            any = true;
            Bullet(Text(item));
        }

        if (!any)
        {
            Bullet(empty);
        }

        return Line();
    }

    [System.Text.RegularExpressions.GeneratedRegex(@"^(\d*)([.)+-])")]
    private static partial System.Text.RegularExpressions.Regex ListMarker();

    public override string ToString() => _text.ToString().TrimEnd('\n') + "\n";
}
