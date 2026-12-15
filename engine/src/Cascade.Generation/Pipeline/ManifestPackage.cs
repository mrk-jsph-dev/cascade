namespace Cascade.Generation.Pipeline;

/// <summary>A centrally pinned package.</summary>
/// <param name="Id">Package id.</param>
/// <param name="Version">Version.</param>
public sealed record ManifestPackage(string Id, string Version);
