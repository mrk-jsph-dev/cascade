using System.IO.Compression;
using System.Text;

namespace Cascade.Generation.Packaging;

/// <summary>
/// Packages generated files into a ZIP archive whose bytes depend only on the file paths and
/// contents.
/// </summary>
/// <remarks>
/// Sources of nondeterminism in ZIP output are removed explicitly: entries are sorted by ordinal
/// path, every entry gets the same DOS timestamp (1980-01-01, the format's epoch) and the same
/// Unix mode, text is encoded as UTF-8 without a BOM, and line endings are normalized to LF.
/// Identical input therefore yields an identical SHA-256, which lets the in-browser output be
/// compared byte-for-byte with output produced by a native build.
/// </remarks>
public static class DeterministicZip
{
    /// <summary>Default upper bound on the compressed archive size (25 MiB).</summary>
    public const long DefaultMaxArchiveBytes = 25L * 1024 * 1024;

    /// <summary>Default upper bound on the number of entries.</summary>
    public const int DefaultMaxEntries = 5_000;

    // S_IFREG | 0644 (regular file, rw-r--r--). ZIP stores Unix mode bits in the high 16 bits
    // of the external attributes field.
    private const int RegularFileMode0644 = 0x81A4;

    private static readonly DateTimeOffset FixedTimestamp = new(1980, 1, 1, 0, 0, 0, TimeSpan.Zero);
    private static readonly UTF8Encoding Utf8NoBom = new(encoderShouldEmitUTF8Identifier: false);

    /// <summary>Builds the archive.</summary>
    /// <param name="files">Files to package, in any order.</param>
    /// <param name="maxArchiveBytes">Compressed size limit.</param>
    /// <param name="maxEntries">Entry count limit.</param>
    /// <returns>The archive bytes.</returns>
    /// <exception cref="UnsafePathException">A path is unsafe or duplicates another case-insensitively.</exception>
    /// <exception cref="GenerationLimitException">A size or entry limit is exceeded.</exception>
    public static byte[] Create(
        IEnumerable<GeneratedFile> files,
        long maxArchiveBytes = DefaultMaxArchiveBytes,
        int maxEntries = DefaultMaxEntries)
    {
        ArgumentNullException.ThrowIfNull(files);
        List<GeneratedFile> ordered = [.. files.OrderBy(f => f.Path, StringComparer.Ordinal)];
        if (ordered.Count > maxEntries)
        {
            throw new GenerationLimitException($"Archive would contain {ordered.Count} files; the limit is {maxEntries}.");
        }

        // Case-insensitive file systems (default Windows and macOS) would merge such entries on extraction.
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        using var output = new MemoryStream();
        using (var archive = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (GeneratedFile file in ordered)
            {
                SafePath.EnsureValid(file.Path);
                if (!seen.Add(file.Path))
                {
                    throw new UnsafePathException(file.Path, "duplicate path (case-insensitive)");
                }

                WriteEntry(archive, file);

                // The entry stream is disposed inside WriteEntry, which flushes its compressed bytes
                // to the output, so the length here includes this entry.
                EnsureWithinLimit(output.Length, maxArchiveBytes);
            }
        }

        // Disposing the archive appends the central directory; check the final size as well.
        EnsureWithinLimit(output.Length, maxArchiveBytes);
        return output.ToArray();
    }

    private static void WriteEntry(ZipArchive archive, GeneratedFile file)
    {
        ZipArchiveEntry entry = archive.CreateEntry(file.Path, CompressionLevel.Optimal);
        entry.LastWriteTime = FixedTimestamp;
        entry.ExternalAttributes = RegularFileMode0644 << 16;
        using Stream entryStream = entry.Open();
        entryStream.Write(Utf8NoBom.GetBytes(NormalizeLineEndings(file.Content)));
    }

    private static void EnsureWithinLimit(long length, long maxArchiveBytes)
    {
        if (length > maxArchiveBytes)
        {
            throw new GenerationLimitException($"Archive exceeds the {maxArchiveBytes:N0}-byte limit.");
        }
    }

    private static string NormalizeLineEndings(string content) =>
        content.Contains('\r', StringComparison.Ordinal)
            ? content.Replace("\r\n", "\n", StringComparison.Ordinal).Replace('\r', '\n')
            : content;
}
