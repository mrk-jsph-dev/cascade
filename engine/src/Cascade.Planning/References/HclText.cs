using System.Text;

using Cascade.Packaging;

namespace Cascade.Planning.References;

/// <summary>Literals and names for Terraform files.</summary>
internal static class HclText
{
    /// <summary>
    /// A quoted Terraform string. Quote and backslash are escaped, the openers of an interpolation
    /// (<c>${</c>) and a directive (<c>%{</c>) are doubled so they stay text, and line breaks and other
    /// control characters, which a quoted string cannot contain, become spaces.
    /// </summary>
    public static string String(string value) => $"\"{Inside(value)}\"";

    /// <summary>The same escaping without the quotes, for a value that is one part of a quoted string.</summary>
    public static string Inside(string value)
    {
        var builder = new StringBuilder(value.Length);
        for (int i = 0; i < value.Length; i++)
        {
            char c = value[i];
            if (c is '$' or '%' && i + 1 < value.Length && value[i + 1] == '{')
            {
                builder.Append(c).Append(c);
            }
            else if (c is '\\' or '"')
            {
                builder.Append('\\').Append(c);
            }
            else
            {
                builder.Append(char.IsControl(c) || c is '\u2028' or '\u2029' ? ' ' : c);
            }
        }

        return builder.ToString();
    }

    /// <summary>A comment line's text: control characters and Unicode line breaks become spaces.</summary>
    public static string Comment(string value) => Escape.CommentLine(value);

    /// <summary>
    /// orders-api → orders_api; "2fa" → x_2fa, because a name cannot start with a digit. A document read
    /// without schema validation can hold any slug, so every other character becomes an underscore too.
    /// </summary>
    public static string Identifier(string slug)
    {
        string name = string.Concat(slug.Select(c => char.IsAsciiLetterOrDigit(c) ? c : '_'));
        return name.Length > 0 && char.IsAsciiLetter(name[0]) ? name : "x_" + name;
    }

    /// <summary>A list of strings on one line.</summary>
    public static string List(IEnumerable<string> values) => "[" + string.Join(", ", values.Select(String)) + "]";
}
