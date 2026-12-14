namespace Cascade.Generation.Packaging;

/// <summary>
/// Validates generated archive entry paths before they are written.
/// </summary>
/// <remarks>
/// The rules prevent "zip slip" (entries such as <c>../x</c> or <c>/etc/x</c> that escape the
/// extraction directory when unpacked) and reject names that fail on common file systems:
/// a restrictive ASCII character set, no empty or dot segments, no trailing dots, no Windows
/// device names (<c>CON</c>, <c>NUL</c>, …, even with an extension), and bounded length and depth.
/// </remarks>
public static class SafePath
{
    /// <summary>Maximum path length in characters; leaves headroom below the Windows MAX_PATH of 260.</summary>
    public const int MaxLength = 240;

    /// <summary>Maximum number of path segments.</summary>
    public const int MaxDepth = 16;

    private static readonly HashSet<string> WindowsReservedNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "CON", "PRN", "AUX", "NUL",
        "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9",
        "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
    };

    /// <summary>Throws <see cref="UnsafePathException"/> if <paramref name="path"/> violates any rule.</summary>
    /// <param name="path">Forward-slash relative path.</param>
    public static void EnsureValid(string path)
    {
        if (string.IsNullOrEmpty(path))
        {
            throw new UnsafePathException(path ?? string.Empty, "empty path");
        }

        if (path.Length > MaxLength)
        {
            throw new UnsafePathException(path, $"longer than {MaxLength} characters");
        }

        foreach (char c in path)
        {
            if (!(char.IsAsciiLetterOrDigit(c) || c is '.' or '_' or '-' or '/'))
            {
                throw new UnsafePathException(path, $"character '{c}' is not allowed");
            }
        }

        string[] segments = path.Split('/');
        if (segments.Length > MaxDepth)
        {
            throw new UnsafePathException(path, $"deeper than {MaxDepth} levels");
        }

        foreach (string segment in segments)
        {
            EnsureValidSegment(path, segment);
        }
    }

    private static void EnsureValidSegment(string path, string segment)
    {
        if (segment.Length == 0)
        {
            throw new UnsafePathException(path, "absolute path or empty segment");
        }

        if (segment is "." or "..")
        {
            throw new UnsafePathException(path, "relative traversal segment");
        }

        if (segment.EndsWith('.'))
        {
            throw new UnsafePathException(path, "segment ends with '.'");
        }

        string stem = segment.Split('.')[0];
        if (WindowsReservedNames.Contains(stem))
        {
            throw new UnsafePathException(path, $"'{stem}' is a reserved file name on Windows");
        }
    }
}
