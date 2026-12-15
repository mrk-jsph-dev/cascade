using System.Diagnostics.CodeAnalysis;
using System.Globalization;

namespace Cascade.Catalog.Versions;

/// <summary>
/// A NuGet-style version: <c>major.minor.patch</c>, an optional fourth component and an optional
/// pre-release label. Build metadata (<c>+…</c>) is ignored, as NuGet ignores it when comparing.
/// </summary>
/// <remarks>
/// Pre-release labels compare dot-separated identifiers in order: numeric identifiers numerically,
/// others ordinally (case-insensitive), numeric before alphanumeric, and a release sorts after all
/// of its pre-releases (SemVer 2.0.0 §11).
/// </remarks>
public sealed record SemanticVersion : IComparable<SemanticVersion>
{
    private SemanticVersion(int major, int minor, int patch, int revision, string release)
    {
        Major = major;
        Minor = minor;
        Patch = patch;
        Revision = revision;
        Release = release;
    }

    /// <summary>Major component.</summary>
    public int Major { get; }

    /// <summary>Minor component.</summary>
    public int Minor { get; }

    /// <summary>Patch component.</summary>
    public int Patch { get; }

    /// <summary>Fourth component; 0 when absent.</summary>
    public int Revision { get; }

    /// <summary>Pre-release label without the leading hyphen; empty for releases.</summary>
    public string Release { get; }

    /// <summary>Whether the version has a pre-release label.</summary>
    public bool IsPrerelease => Release.Length > 0;

    /// <summary>Parses a version.</summary>
    public static bool TryParse(string? text, [NotNullWhen(true)] out SemanticVersion? version)
    {
        version = null;
        if (string.IsNullOrWhiteSpace(text))
        {
            return false;
        }

        string value = text.Trim();
        int plus = value.IndexOf('+', StringComparison.Ordinal);
        if (plus >= 0)
        {
            value = value[..plus];
        }

        string release = string.Empty;
        int dash = value.IndexOf('-', StringComparison.Ordinal);
        if (dash >= 0)
        {
            release = value[(dash + 1)..];
            value = value[..dash];
            if (release.Length == 0 || release.Split('.').Any(part => part.Length == 0 || !part.All(c => char.IsAsciiLetterOrDigit(c) || c == '-')))
            {
                return false;
            }
        }

        string[] parts = value.Split('.');
        if (parts.Length is < 2 or > 4)
        {
            return false;
        }

        var numbers = new int[4];
        for (int i = 0; i < parts.Length; i++)
        {
            if (parts[i].Length == 0 || !parts[i].All(char.IsAsciiDigit)
                || !int.TryParse(parts[i], NumberStyles.None, CultureInfo.InvariantCulture, out numbers[i]))
            {
                return false;
            }
        }

        version = new SemanticVersion(numbers[0], numbers[1], numbers[2], numbers[3], release);
        return true;
    }

    /// <summary>Parses a version.</summary>
    /// <exception cref="FormatException">The text is not a version.</exception>
    public static SemanticVersion Parse(string text) =>
        TryParse(text, out SemanticVersion? version) ? version : throw new FormatException($"'{text}' is not a version.");

    /// <summary>Whether both versions share major and minor components.</summary>
    public bool SameMinor(SemanticVersion other)
    {
        ArgumentNullException.ThrowIfNull(other);
        return Major == other.Major && Minor == other.Minor;
    }

    /// <inheritdoc/>
    public int CompareTo(SemanticVersion? other)
    {
        if (other is null)
        {
            return 1;
        }

        int result = Major.CompareTo(other.Major);
        result = result != 0 ? result : Minor.CompareTo(other.Minor);
        result = result != 0 ? result : Patch.CompareTo(other.Patch);
        result = result != 0 ? result : Revision.CompareTo(other.Revision);
        return result != 0 ? result : CompareRelease(Release, other.Release);
    }

    /// <summary>Whether the left version sorts before the right one.</summary>
    public static bool operator <(SemanticVersion left, SemanticVersion right) => Compare(left, right) < 0;

    /// <summary>Whether the left version sorts after the right one.</summary>
    public static bool operator >(SemanticVersion left, SemanticVersion right) => Compare(left, right) > 0;

    /// <summary>Whether the left version sorts before or equals the right one.</summary>
    public static bool operator <=(SemanticVersion left, SemanticVersion right) => Compare(left, right) <= 0;

    /// <summary>Whether the left version sorts after or equals the right one.</summary>
    public static bool operator >=(SemanticVersion left, SemanticVersion right) => Compare(left, right) >= 0;

    /// <summary>Whether two versions denote the same release (pre-release labels ignore case).</summary>
    public bool Equals(SemanticVersion? other) => other is not null && CompareTo(other) == 0;

    /// <inheritdoc/>
    public override int GetHashCode() =>
        HashCode.Combine(Major, Minor, Patch, Revision, Release.ToUpperInvariant());

    /// <summary>Formats as <c>major.minor.patch[.revision][-release]</c>.</summary>
    public override string ToString()
    {
        string core = Revision == 0
            ? string.Create(CultureInfo.InvariantCulture, $"{Major}.{Minor}.{Patch}")
            : string.Create(CultureInfo.InvariantCulture, $"{Major}.{Minor}.{Patch}.{Revision}");
        return IsPrerelease ? $"{core}-{Release}" : core;
    }

    private static int Compare(SemanticVersion left, SemanticVersion right)
    {
        ArgumentNullException.ThrowIfNull(left);
        return left.CompareTo(right);
    }

    private static int CompareRelease(string left, string right)
    {
        if (left.Length == 0 || right.Length == 0)
        {
            // A release (no label) sorts after any pre-release of the same version.
            return left.Length == right.Length ? 0 : left.Length == 0 ? 1 : -1;
        }

        string[] a = left.Split('.');
        string[] b = right.Split('.');
        for (int i = 0; i < Math.Min(a.Length, b.Length); i++)
        {
            bool aNumeric = int.TryParse(a[i], NumberStyles.None, CultureInfo.InvariantCulture, out int an);
            bool bNumeric = int.TryParse(b[i], NumberStyles.None, CultureInfo.InvariantCulture, out int bn);
            int result = (aNumeric, bNumeric) switch
            {
                (true, true) => an.CompareTo(bn),
                (true, false) => -1,
                (false, true) => 1,
                _ => string.Compare(a[i], b[i], StringComparison.OrdinalIgnoreCase),
            };
            if (result != 0)
            {
                return result;
            }
        }

        return a.Length.CompareTo(b.Length);
    }
}
