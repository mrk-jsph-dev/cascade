namespace Cascade.Catalog.Resolution;

/// <summary>The effective option of one category for one component.</summary>
/// <param name="Category">Category key.</param>
/// <param name="Option">Option key as written in the document; it may not exist in the catalog.</param>
/// <param name="Provenance">Where the choice comes from.</param>
public sealed record ResolvedOption(string Category, string Option, Provenance Provenance);
