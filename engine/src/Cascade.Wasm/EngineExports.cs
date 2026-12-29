using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text.Json;
using Cascade.Catalog;
using Cascade.Model;
using Cascade.Model.Serialization;
using Cascade.Planning;
using Cascade.Planning.Comparison;
using Cascade.Planning.Package;
using Cascade.Planning.References;
using Cascade.Validation;

namespace Cascade.Wasm;

/// <summary>
/// Methods exported to JavaScript through <c>[JSExport]</c>. The JSExport source generator emits
/// marshalling stubs at build time; the worker obtains them with
/// <c>runtime.getAssemblyExports("Cascade.Wasm.dll")</c>.
/// </summary>
/// <remarks>
/// The runtime is single-threaded, and every call runs to completion on the worker's thread.
/// No state is kept between calls.
/// </remarks>
[SupportedOSPlatform("browser")]
public static partial class EngineExports
{
    /// <summary>Returns the engine assembly version.</summary>
    [JSExport]
    public static string Version() =>
        typeof(EngineExports).Assembly.GetName().Version?.ToString() ?? "0.0.0";

    /// <summary>
    /// Validates a document and returns the <see cref="ValidationReport"/> as camel-case JSON.
    /// </summary>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    /// <exception cref="Cascade.Model.Serialization.DocumentFormatException">The document cannot be read.</exception>
    [JSExport]
    public static string Validate(string documentJson)
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(documentJson);
        return JsonSerializer.Serialize(ArchitectureValidator.Validate(document), ValidationJsonContext.Default.ValidationReport);
    }

    /// <summary>
    /// Returns the catalog compiled into this engine (dependencies, deployment targets, practices,
    /// pipeline steps and the descriptors of every validation code) as camel-case JSON, so the UI is built from the same
    /// data the validator and the plan package use.
    /// </summary>
    [JSExport]
    public static string Catalog() =>
        JsonSerializer.Serialize(
            new CatalogBundle(
                CatalogSet.Embedded.Dependencies,
                CatalogSet.Embedded.Providers,
                CatalogSet.Embedded.Practices,
                CatalogSet.Embedded.Pipeline,
                PipelineExportSupport.All,
                RuleSet.Current),
            HostJsonContext.Default.CatalogBundle);

    /// <summary>
    /// Builds the plan package for a document and returns its <see cref="PlanPreview"/> (archive
    /// name, readiness and file list) as camel-case JSON.
    /// </summary>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    /// <param name="includeInfrastructure">Include the infrastructure reference when it is available.</param>
    /// <param name="includePipeline">Include the pipeline reference when it is available.</param>
    /// <param name="includeTerraform">Include the Terraform reference when it is available.</param>
    /// <param name="earlierJson">The earlier design, for a change plan; empty for a full plan.</param>
    /// <param name="design">The design to plan: architecture, cloud or pipeline; empty for the whole project.</param>
    [JSExport]
    public static string PlanPreview(string documentJson, bool includeInfrastructure, bool includePipeline, bool includeTerraform, string earlierJson, string design) =>
        JsonSerializer.Serialize(PlanPackageBuilder.Preview(Plan(documentJson, includeInfrastructure, includePipeline, includeTerraform, earlierJson, design)), PlanningJsonContext.Default.PlanPreview);

    /// <summary>
    /// Builds the plan package's deterministic ZIP archive: byte-identical to
    /// <c>cascade plan --out file.zip</c> for the same documents.
    /// </summary>
    /// <exception cref="InvalidOperationException">The design has blocking errors.</exception>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    /// <param name="includeInfrastructure">Include the infrastructure reference when it is available.</param>
    /// <param name="includePipeline">Include the pipeline reference when it is available.</param>
    /// <param name="includeTerraform">Include the Terraform reference when it is available.</param>
    /// <param name="earlierJson">The earlier design, for a change plan; empty for a full plan.</param>
    /// <param name="design">The design to plan: architecture, cloud or pipeline; empty for the whole project.</param>
    [JSExport]
    public static byte[] PlanArchive(string documentJson, bool includeInfrastructure, bool includePipeline, bool includeTerraform, string earlierJson, string design) =>
        PlanPackageBuilder.CreateArchive(Plan(documentJson, includeInfrastructure, includePipeline, includeTerraform, earlierJson, design));

    /// <summary>
    /// Compares two versions of a design and returns the <see cref="DesignComparison"/> as camel-case
    /// JSON: the same text as <c>cascade compare</c> for the same documents.
    /// </summary>
    /// <param name="beforeJson">The older version, a current-version document as serialized by the web app.</param>
    /// <param name="afterJson">The newer version.</param>
    [JSExport]
    public static string Compare(string beforeJson, string afterJson) =>
        JsonSerializer.Serialize(
            DesignComparer.Compare(CascadeDocumentSerializer.Deserialize(beforeJson), CascadeDocumentSerializer.Deserialize(afterJson)),
            PlanningJsonContext.Default.DesignComparison);

    /// <summary>Draws one page of a document as a static SVG, as the plan package draws its diagrams.</summary>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    /// <param name="pageId">The id of the page to draw.</param>
    [JSExport]
    public static string PageSvg(string documentJson, string pageId) =>
        PageImages.Svg(CascadeDocumentSerializer.Deserialize(documentJson), pageId);

    /// <summary>Every page of a document as SVGs in one deterministic ZIP archive.</summary>
    /// <param name="documentJson">A current-version document, as serialized by the web app.</param>
    [JSExport]
    public static byte[] PageImagesArchive(string documentJson) =>
        PageImages.Archive(CascadeDocumentSerializer.Deserialize(documentJson));

    private static PlanPackage Plan(string documentJson, bool includeInfrastructure, bool includePipeline, bool includeTerraform, string earlierJson, string design)
    {
        CascadeDocument document = CascadeDocumentSerializer.Deserialize(documentJson);
        PlanOptions options = new() { IncludeInfrastructure = includeInfrastructure, IncludePipeline = includePipeline, IncludeTerraform = includeTerraform, Design = Area(design) };
        return earlierJson.Length == 0
            ? PlanPackageBuilder.Build(document, options)
            : PlanPackageBuilder.BuildChange(CascadeDocumentSerializer.Deserialize(earlierJson), document, options);
    }

    private static DesignArea? Area(string design) => design switch
    {
        "" => null,
        "architecture" => DesignArea.Architecture,
        "cloud" => DesignArea.Cloud,
        "pipeline" => DesignArea.Pipeline,
        _ => throw new ArgumentException($"Unknown design \"{design}\".", nameof(design)),
    };
}
