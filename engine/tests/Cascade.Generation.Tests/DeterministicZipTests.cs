using System.IO.Compression;
using Cascade.Generation.Packaging;

namespace Cascade.Generation.Tests;

public class DeterministicZipTests
{
    private static readonly GeneratedFile[] Files =
    [
        new("b/second.txt", "two\r\nlines"),
        new("a/first.txt", "one"),
    ];

    [Fact]
    public void Identical_input_produces_identical_bytes_regardless_of_order()
    {
        byte[] first = DeterministicZip.Create(Files);
        byte[] second = DeterministicZip.Create(Files.Reverse());

        Assert.Equal(first, second);
    }

    [Fact]
    public void Entries_are_sorted_normalized_and_timestamped_consistently()
    {
        using var archive = new ZipArchive(new MemoryStream(DeterministicZip.Create(Files)));

        Assert.Equal(["a/first.txt", "b/second.txt"], archive.Entries.Select(e => e.FullName));
        Assert.All(archive.Entries, e => Assert.Equal(1980, e.LastWriteTime.Year));
        Assert.All(archive.Entries, e => Assert.Equal(0x81A4, e.ExternalAttributes >>> 16));
        using var reader = new StreamReader(archive.GetEntry("b/second.txt")!.Open());
        Assert.Equal("two\nlines", reader.ReadToEnd());
    }

    [Fact]
    public void Case_insensitive_duplicates_are_rejected() =>
        Assert.Throws<UnsafePathException>(() => DeterministicZip.Create([new("A.txt", "1"), new("a.txt", "2")]));

    [Fact]
    public void Entry_limit_is_enforced() =>
        Assert.Throws<GenerationLimitException>(() => DeterministicZip.Create(Files, maxEntries: 1));

    [Fact]
    public void Oversized_first_entry_fails_before_later_entries_are_validated()
    {
        // The second entry has an invalid path. If the size check after the first entry did not see
        // that entry's flushed compressed bytes, packaging would reach the second entry and throw
        // UnsafePathException instead.
        GeneratedFile[] files =
        [
            new("a.txt", Incompressible(20_000)),
            new("b/../escape.txt", "x"),
        ];

        Assert.Throws<GenerationLimitException>(() => DeterministicZip.Create(files, maxArchiveBytes: 5_000));
    }

    private static string Incompressible(int length)
    {
        // Deterministic pseudo-random letters defeat DEFLATE, so compressed size ≈ input size.
        var chars = new char[length];
        uint state = 2463534242;
        for (int i = 0; i < length; i++)
        {
            state ^= state << 13;
            state ^= state >> 17;
            state ^= state << 5;
            chars[i] = (char)('a' + (state % 26));
        }

        return new string(chars);
    }
}
