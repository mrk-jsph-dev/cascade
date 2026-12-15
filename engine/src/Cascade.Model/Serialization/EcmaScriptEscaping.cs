using System.Globalization;
using System.Text;

namespace Cascade.Model.Serialization;

/// <summary>
/// Rewrites string escapes in System.Text.Json output to the ones JSON.stringify produces.
/// </summary>
/// <remarks>
/// Even with the relaxed encoder, System.Text.Json escapes characters that JSON does not require
/// escaping: supplementary-plane characters (as surrogate pairs), U+2028/U+2029, DEL, and some
/// other code points, and it writes hexadecimal digits in upper case. JSON.stringify escapes only
/// quotation mark, reverse solidus, control characters (with the short forms \b \t \n \f \r where
/// they exist, otherwise lower-case \u00xx) and unpaired surrogates (lower-case). Outside string
/// literals JSON text contains no backslashes, so a linear scan over the whole text is enough.
/// </remarks>
internal static class EcmaScriptEscaping
{
    /// <summary>Returns <paramref name="json"/> with every \u escape normalized.</summary>
    internal static string Normalize(string json)
    {
        int first = json.IndexOf("\\u", StringComparison.Ordinal);
        if (first < 0)
        {
            return json;
        }

        var builder = new StringBuilder(json.Length);
        int i = 0;
        while (i < json.Length)
        {
            char c = json[i];
            if (c != '\\')
            {
                builder.Append(c);
                i++;
                continue;
            }

            if (json[i + 1] != 'u')
            {
                // Two-character escape (\" \\ \/ \b \f \n \r \t); JSON.stringify uses the same ones.
                builder.Append(c).Append(json[i + 1]);
                i += 2;
                continue;
            }

            char code = ParseHex(json, i + 2);
            i += 6;
            if (char.IsHighSurrogate(code) && i + 5 < json.Length && json[i] == '\\' && json[i + 1] == 'u'
                && char.IsLowSurrogate(ParseHex(json, i + 2)))
            {
                builder.Append(code).Append(ParseHex(json, i + 2));
                i += 6;
            }
            else
            {
                AppendEcmaScript(builder, code);
            }
        }

        return builder.ToString();
    }

    private static char ParseHex(string text, int start)
    {
        return (char)ushort.Parse(text.AsSpan(start, 4), NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture);
    }

    private static void AppendEcmaScript(StringBuilder builder, char code)
    {
        switch (code)
        {
            case '"': builder.Append("\\\""); break;
            case '\\': builder.Append("\\\\"); break;
            case '\b': builder.Append("\\b"); break;
            case '\t': builder.Append("\\t"); break;
            case '\n': builder.Append("\\n"); break;
            case '\f': builder.Append("\\f"); break;
            case '\r': builder.Append("\\r"); break;
            default:
                if (code < ' ' || char.IsSurrogate(code))
                {
                    builder.Append("\\u").Append(((int)code).ToString("x4", CultureInfo.InvariantCulture));
                }
                else
                {
                    builder.Append(code);
                }

                break;
        }
    }
}
