using System.Text;

using Cascade.Packaging;

namespace Cascade.Planning.References;

/// <summary>Literals and identifiers for Bicep files.</summary>
internal static class BicepText
{
    /// <summary>
    /// Words that cannot be used as Bicep identifiers, plus the symbols the template defines itself,
    /// so a component slug never collides with them.
    /// </summary>
    public static readonly IReadOnlyList<string> Reserved =
    [
        "as", "assert", "existing", "false", "for", "func", "if", "import", "in", "metadata", "module", "null", "output",
        "param", "provider", "resource", "targetScope", "true", "type", "using", "var", "with",
        "location", "namePrefix", "logAnalytics", "containerAppsEnvironment",
    ];

    /// <summary>
    /// A single-quoted Bicep string. Backslash, quote and the interpolation opener are escaped, and
    /// line breaks (which free text cannot contain, but a template must never emit raw) become spaces.
    /// </summary>
    public static string String(string value)
    {
        var builder = new StringBuilder(value.Length + 2).Append('\'');
        for (int i = 0; i < value.Length; i++)
        {
            char c = value[i];
            switch (c)
            {
                case '\\':
                    builder.Append(@"\\");
                    break;
                case '\'':
                    builder.Append(@"\'");
                    break;
                case '$' when i + 1 < value.Length && value[i + 1] == '{':
                    builder.Append(@"\$");
                    break;
                case '\r' or '\n' or '\t':
                    builder.Append(' ');
                    break;
                default:
                    builder.Append(c);
                    break;
            }
        }

        return builder.Append('\'').ToString();
    }

    /// <summary>
    /// <paramref name="name"/> as a Bicep identifier. A document given to the CLI is not checked against
    /// the schema, so the slugs and channel names behind it can hold anything: every character an
    /// identifier cannot have is left out, and a name that starts with none of its letters gets one.
    /// </summary>
    public static string Identifier(string name)
    {
        string kept = string.Concat(name.Where(char.IsAsciiLetterOrDigit));
        return kept.Length > 0 && char.IsAsciiLetter(kept[0]) ? kept : "x" + kept;
    }

    /// <summary>A comment line's text: control characters and Unicode line breaks become spaces.</summary>
    public static string Comment(string value) => Escape.CommentLine(value);

    /// <summary>ordersApiImage → ORDERS_API_IMAGE; ordersDbStorageSizeGB → ORDERS_DB_STORAGE_SIZE_GB.</summary>
    public static string EnvironmentVariable(string identifier)
    {
        var builder = new StringBuilder(identifier.Length + 4);
        for (int i = 0; i < identifier.Length; i++)
        {
            char c = identifier[i];
            if (char.IsAsciiLetterUpper(c) && i > 0 && !char.IsAsciiLetterUpper(identifier[i - 1]))
            {
                builder.Append('_');
            }

            builder.Append(char.ToUpperInvariant(c));
        }

        return builder.ToString();
    }
}
