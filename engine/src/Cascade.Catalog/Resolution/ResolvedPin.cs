namespace Cascade.Catalog.Resolution;

/// <summary>A package version the document pins for one component.</summary>
/// <param name="PackageId">Package id.</param>
/// <param name="Version">Pinned version as written; it may not parse.</param>
/// <param name="Provenance"><see cref="Provenance.Inherited"/> or <see cref="Provenance.Overridden"/>.</param>
public sealed record ResolvedPin(string PackageId, string Version, Provenance Provenance);
