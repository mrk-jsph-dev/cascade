using Cascade.Catalog.Data;
using Cascade.Catalog.Practices;
using Cascade.Planning.References;
using Cascade.Validation;

namespace Cascade.Wasm;

/// <summary>The four catalog files and the rule descriptors, sent to the web app in one message.</summary>
/// <param name="Dependencies">Packages, options and tested profiles.</param>
/// <param name="Providers">Deployment targets.</param>
/// <param name="Practices">Practices baseline.</param>
/// <param name="Pipeline">CI/CD practices.</param>
/// <param name="PipelineExports">Per pipeline platform, the practices its file can include.</param>
/// <param name="Rules">Titles and rationales of every validation code.</param>
public sealed record CatalogBundle(DependencyCatalog Dependencies, ProviderCatalog Providers, PracticesBaseline Practices, PipelineCatalog Pipeline, IReadOnlyList<PipelineExportSupport> PipelineExports, RuleSet Rules);
