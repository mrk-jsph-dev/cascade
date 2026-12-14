namespace Cascade.Generation.Packaging;

/// <summary>A file produced by generation: a relative archive path and UTF-8 text content.</summary>
/// <param name="Path">Forward-slash relative path; validated by <see cref="SafePath"/> before packaging.</param>
/// <param name="Content">File text. Line endings are normalized to LF when archived.</param>
public sealed record GeneratedFile(string Path, string Content);
