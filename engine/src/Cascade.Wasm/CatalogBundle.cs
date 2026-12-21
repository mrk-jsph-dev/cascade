using Cascade.Catalog.Data;
using Cascade.Catalog.Practices;
using Cascade.Validation;

namespace Cascade.Wasm;

/// <summary>The three catalog files and the rule descriptors, sent to the web app in one message.</summary>
/// <param name="Dependencies">Packages, options and tested profiles.</param>
/// <param name="Providers">Deployment targets.</param>
/// <param name="Practices">Practices baseline.</param>
/// <param name="Rules">Titles and rationales of every validation code.</param>
public sealed record CatalogBundle(DependencyCatalog Dependencies, ProviderCatalog Providers, PracticesBaseline Practices, RuleSet Rules);
