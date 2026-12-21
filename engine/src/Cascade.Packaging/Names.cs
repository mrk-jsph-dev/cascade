using System.Text;

namespace Cascade.Packaging;

/// <summary>
/// Conversions from document names to identifiers and slugs. Inputs are schema-validated:
/// slugs are lower-case kebab-case and code names are ASCII letters and digits, so every
/// PascalCase result starts with an upper-case letter and is a valid identifier.
/// </summary>
internal static class Names
{
    /// <summary>placeOrder → PlaceOrder.</summary>
    public static string Pascal(string name) =>
        name.Length == 0 ? name : string.Concat(char.ToUpperInvariant(name[0]).ToString(), name.AsSpan(1));

    /// <summary>PlaceOrder → placeOrder.</summary>
    public static string Camel(string name) =>
        name.Length == 0 ? name : string.Concat(char.ToLowerInvariant(name[0]).ToString(), name.AsSpan(1));

    /// <summary>order-service → OrderService.</summary>
    public static string FromSlug(string slug)
    {
        var builder = new StringBuilder(slug.Length);
        foreach (string part in slug.Split('-', StringSplitOptions.RemoveEmptyEntries))
        {
            builder.Append(Pascal(part));
        }

        return builder.ToString();
    }

    /// <summary>
    /// Free text → kebab-case slug: letters and digits kept, every other run of characters becomes
    /// one hyphen. "E-commerce Platform" → e-commerce-platform. Falls back to <paramref name="fallback"/>
    /// when nothing remains.
    /// </summary>
    public static string SlugFromText(string text, string fallback)
    {
        var builder = new StringBuilder(text.Length);
        foreach (char c in text)
        {
            if (char.IsAsciiLetterOrDigit(c))
            {
                builder.Append(char.ToLowerInvariant(c));
            }
            else if (builder.Length > 0 && builder[^1] != '-')
            {
                builder.Append('-');
            }
        }

        string slug = builder.ToString().Trim('-');
        if (slug.Length > 0 && char.IsAsciiDigit(slug[0]))
        {
            slug = $"x-{slug}";
        }

        return slug.Length == 0 ? fallback : slug[..Math.Min(slug.Length, 60)].TrimEnd('-');
    }
}
