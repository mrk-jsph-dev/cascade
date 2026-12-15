namespace Cascade.Catalog.Licensing;

/// <summary>
/// Classifies SPDX license expressions: permissive licenses pass, copyleft and commercial terms
/// warn, and unrecognized licenses block.
/// </summary>
/// <remarks>
/// <c>A OR B</c> lets the consumer choose, so the least restrictive alternative counts;
/// <c>A AND B</c> imposes both, so the most restrictive counts. <c>WITH</c> exceptions
/// (such as Classpath-exception-2.0) are treated as the base license, which errs on the strict
/// side. Parentheses are not supported; the catalog does not need them.
/// </remarks>
public static class LicensePolicy
{
    private static readonly Dictionary<string, LicenseClass> Known = new(StringComparer.OrdinalIgnoreCase)
    {
        ["MIT"] = LicenseClass.Permissive,
        ["Apache-2.0"] = LicenseClass.Permissive,
        ["BSD-2-Clause"] = LicenseClass.Permissive,
        ["BSD-3-Clause"] = LicenseClass.Permissive,
        ["PostgreSQL"] = LicenseClass.Permissive,
        ["ISC"] = LicenseClass.Permissive,
        ["MS-PL"] = LicenseClass.Permissive,
        ["Zlib"] = LicenseClass.Permissive,
        ["MPL-2.0"] = LicenseClass.WeakCopyleft,
        ["LGPL-2.1-only"] = LicenseClass.WeakCopyleft,
        ["LGPL-2.1-or-later"] = LicenseClass.WeakCopyleft,
        ["LGPL-3.0-only"] = LicenseClass.WeakCopyleft,
        ["LGPL-3.0-or-later"] = LicenseClass.WeakCopyleft,
        ["EPL-2.0"] = LicenseClass.WeakCopyleft,
        ["GPL-2.0-only"] = LicenseClass.StrongCopyleft,
        ["GPL-2.0-or-later"] = LicenseClass.StrongCopyleft,
        ["GPL-3.0-only"] = LicenseClass.StrongCopyleft,
        ["GPL-3.0-or-later"] = LicenseClass.StrongCopyleft,
        ["AGPL-3.0-only"] = LicenseClass.StrongCopyleft,
        ["AGPL-3.0-or-later"] = LicenseClass.StrongCopyleft,
    };

    /// <summary>Classifies an SPDX expression.</summary>
    public static LicenseClass Classify(string? expression)
    {
        if (string.IsNullOrWhiteSpace(expression) || expression.Contains('(', StringComparison.Ordinal))
        {
            return LicenseClass.Unknown;
        }

        return expression.Split(" OR ", StringSplitOptions.TrimEntries)
            .Select(alternative => alternative.Split(" AND ", StringSplitOptions.TrimEntries).Select(ClassifyTerm).Max())
            .Min();
    }

    private static LicenseClass ClassifyTerm(string term)
    {
        string id = term.Split(" WITH ", StringSplitOptions.TrimEntries)[0];
        if (Known.TryGetValue(id, out LicenseClass known))
        {
            return known;
        }

        return id.StartsWith("LicenseRef-", StringComparison.Ordinal) ? LicenseClass.Commercial : LicenseClass.Unknown;
    }
}
