using Cascade.Catalog.Data;
using Cascade.Catalog.Practices;

namespace Cascade.Wasm;

/// <summary>The three catalog files, sent to the web app in one message.</summary>
/// <param name="Dependencies">Packages, options and tested profiles.</param>
/// <param name="Providers">Deployment targets.</param>
/// <param name="Practices">Practices baseline.</param>
public sealed record CatalogBundle(DependencyCatalog Dependencies, ProviderCatalog Providers, PracticesBaseline Practices);
