namespace Cascade.Generation.Adapters;

/// <summary>A rendered file with the provenance the manifest records.</summary>
/// <param name="Path">Path relative to the solution root.</param>
/// <param name="Content">Text before normalization.</param>
/// <param name="TemplateId">Template that produced it; empty for files written by code.</param>
/// <param name="NodeIds">Architecture nodes the file implements.</param>
internal sealed record EmittedFile(string Path, string Content, string TemplateId, IReadOnlyList<string> NodeIds);
