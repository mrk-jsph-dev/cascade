using System.Diagnostics.CodeAnalysis;

namespace Cascade.Catalog.Versions;

/// <summary>
/// A NuGet version range: <c>[1.0, 2.0)</c> interval notation, or a bare version meaning
/// "this version or higher".
/// </summary>
/// <remarks>
/// <c>[</c> and <c>]</c> include the bound, <c>(</c> and <c>)</c> exclude it, and an empty side
/// is unbounded. <c>[1.0]</c> is exactly 1.0. Floating ranges (<c>1.*</c>) are not supported;
/// the catalog never uses them because they make restores non-reproducible.
/// </remarks>
public sealed record VersionRange
{
    private VersionRange(SemanticVersion? min, bool minInclusive, SemanticVersion? max, bool maxInclusive)
    {
        Min = min;
        MinInclusive = minInclusive;
        Max = max;
        MaxInclusive = maxInclusive;
    }

    /// <summary>Lower bound; null when unbounded.</summary>
    public SemanticVersion? Min { get; }

    /// <summary>Whether <see cref="Min"/> is allowed.</summary>
    public bool MinInclusive { get; }

    /// <summary>Upper bound; null when unbounded.</summary>
    public SemanticVersion? Max { get; }

    /// <summary>Whether <see cref="Max"/> is allowed.</summary>
    public bool MaxInclusive { get; }

    /// <summary>The range allowing every version.</summary>
    public static VersionRange All { get; } = new(null, false, null, false);

    /// <summary>Parses a range.</summary>
    public static bool TryParse(string? text, [NotNullWhen(true)] out VersionRange? range)
    {
        range = null;
        string value = text?.Trim() ?? string.Empty;
        if (value.Length == 0)
        {
            return false;
        }

        if (SemanticVersion.TryParse(value, out SemanticVersion? floor))
        {
            range = new VersionRange(floor, true, null, false);
            return true;
        }

        if (value.Length < 3 || value[0] is not ('[' or '(') || value[^1] is not (']' or ')'))
        {
            return false;
        }

        bool minInclusive = value[0] == '[';
        bool maxInclusive = value[^1] == ']';
        string[] sides = value[1..^1].Split(',');
        if (sides.Length == 1)
        {
            // [1.0] is the only valid single-version form.
            if (!minInclusive || !maxInclusive || !SemanticVersion.TryParse(sides[0], out SemanticVersion? exact))
            {
                return false;
            }

            range = new VersionRange(exact, true, exact, true);
            return true;
        }

        if (sides.Length != 2)
        {
            return false;
        }

        SemanticVersion? min = null;
        SemanticVersion? max = null;
        if ((sides[0].Trim().Length > 0 && !SemanticVersion.TryParse(sides[0], out min))
            || (sides[1].Trim().Length > 0 && !SemanticVersion.TryParse(sides[1], out max)))
        {
            return false;
        }

        if (min is not null && max is not null && (min > max || (min == max && !(minInclusive && maxInclusive))))
        {
            return false;
        }

        range = new VersionRange(min, minInclusive && min is not null, max, maxInclusive && max is not null);
        return true;
    }

    /// <summary>Parses a range.</summary>
    /// <exception cref="FormatException">The text is not a range.</exception>
    public static VersionRange Parse(string text) =>
        TryParse(text, out VersionRange? range) ? range : throw new FormatException($"'{text}' is not a version range.");

    /// <summary>Whether a version lies in the range.</summary>
    public bool Satisfies(SemanticVersion version)
    {
        ArgumentNullException.ThrowIfNull(version);
        if (Min is not null && (MinInclusive ? version < Min : version <= Min))
        {
            return false;
        }

        return Max is null || (MaxInclusive ? version <= Max : version < Max);
    }

    /// <summary>
    /// Intersects two ranges; null when no version satisfies both. This is the check NuGet's
    /// resolver fails with NU1107 when two dependencies constrain one package incompatibly.
    /// </summary>
    public VersionRange? Intersect(VersionRange other)
    {
        ArgumentNullException.ThrowIfNull(other);
        (SemanticVersion? min, bool minInclusive) = TighterMin(Min, MinInclusive, other.Min, other.MinInclusive);
        (SemanticVersion? max, bool maxInclusive) = TighterMax(Max, MaxInclusive, other.Max, other.MaxInclusive);
        if (min is not null && max is not null && (min > max || (min == max && !(minInclusive && maxInclusive))))
        {
            return null;
        }

        return new VersionRange(min, minInclusive, max, maxInclusive);
    }

    /// <summary>Formats in interval notation.</summary>
    public override string ToString() =>
        Min is not null && Max is null && MinInclusive
            ? Min.ToString()
            : $"{(MinInclusive ? '[' : '(')}{Min}, {Max}{(MaxInclusive ? ']' : ')')}";

    private static (SemanticVersion?, bool) TighterMin(SemanticVersion? a, bool aInclusive, SemanticVersion? b, bool bInclusive)
    {
        if (a is null)
        {
            return (b, bInclusive);
        }

        if (b is null)
        {
            return (a, aInclusive);
        }

        int c = a.CompareTo(b);
        return c > 0 ? (a, aInclusive) : c < 0 ? (b, bInclusive) : (a, aInclusive && bInclusive);
    }

    private static (SemanticVersion?, bool) TighterMax(SemanticVersion? a, bool aInclusive, SemanticVersion? b, bool bInclusive)
    {
        if (a is null)
        {
            return (b, bInclusive);
        }

        if (b is null)
        {
            return (a, aInclusive);
        }

        int c = a.CompareTo(b);
        return c < 0 ? (a, aInclusive) : c > 0 ? (b, bInclusive) : (a, aInclusive && bInclusive);
    }
}
