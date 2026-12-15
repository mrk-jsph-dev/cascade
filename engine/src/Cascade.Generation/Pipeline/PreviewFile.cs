namespace Cascade.Generation.Pipeline;

/// <summary>A generated file's path and text, for the code preview.</summary>
/// <param name="Path">Path inside the archive root.</param>
/// <param name="Content">Normalized text.</param>
public sealed record PreviewFile(string Path, string Content);
