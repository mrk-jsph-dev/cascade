using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization.Metadata;
using Cascade.Catalog.Data;
using Cascade.Catalog.Practices;

namespace Cascade.Catalog;

/// <summary>
/// The four catalog files as one consistent set, read from resources embedded at build time.
/// </summary>
/// <remarks>
/// The files are parsed once per process and are immutable afterwards. Loading checks the
/// cross-references a JSON Schema cannot express: versions agree, ids are unique, every
/// option belongs to a category, defaults and profiles name existing options, and each package
/// has exactly one recommended version.
/// </remarks>
public sealed class CatalogSet
{
    private static readonly Lazy<CatalogSet> EmbeddedSet = new(LoadEmbedded);

    /// <summary>Creates a set from parsed files and checks it.</summary>
    /// <exception cref="CatalogFormatException">The files are inconsistent.</exception>
    public CatalogSet(DependencyCatalog dependencies, ProviderCatalog providers, PracticesBaseline practices, PipelineCatalog pipeline)
    {
        Dependencies = dependencies;
        Providers = providers;
        Practices = practices;
        Pipeline = pipeline;
        CatalogIntegrity.Check(this);
    }

    /// <summary>The catalog compiled into this engine build.</summary>
    public static CatalogSet Embedded => EmbeddedSet.Value;

    /// <summary>Packages, options and profiles.</summary>
    public DependencyCatalog Dependencies { get; }

    /// <summary>Deployment targets.</summary>
    public ProviderCatalog Providers { get; }

    /// <summary>Practices baseline.</summary>
    public PracticesBaseline Practices { get; }

    /// <summary>Practices a pipeline step can name.</summary>
    public PipelineCatalog Pipeline { get; }

    /// <summary>Parses a set from the four files' UTF-8 JSON.</summary>
    /// <exception cref="CatalogFormatException">A file is malformed or the set is inconsistent.</exception>
    public static CatalogSet Parse(ReadOnlySpan<byte> catalogJson, ReadOnlySpan<byte> providersJson, ReadOnlySpan<byte> practicesJson, ReadOnlySpan<byte> pipelineJson) =>
        new(
            Read(catalogJson, CatalogJsonContext.Default.DependencyCatalog, "catalog.json"),
            Read(providersJson, CatalogJsonContext.Default.ProviderCatalog, "providers.json"),
            Read(practicesJson, CatalogJsonContext.Default.PracticesBaseline, "practices.json"),
            Read(pipelineJson, CatalogJsonContext.Default.PipelineCatalog, "pipeline.json"));

    private static CatalogSet LoadEmbedded() =>
        Parse(Resource("catalog.json"), Resource("providers.json"), Resource("practices.json"), Resource("pipeline.json"));

    private static byte[] Resource(string name)
    {
        Assembly assembly = typeof(CatalogSet).Assembly;
        using Stream stream = assembly.GetManifestResourceStream($"Cascade.Catalog.{name}")
            ?? throw new CatalogFormatException($"The engine was built without {name}.");
        using var buffer = new MemoryStream();
        stream.CopyTo(buffer);
        return buffer.ToArray();
    }

    private static T Read<T>(ReadOnlySpan<byte> json, JsonTypeInfo<T> typeInfo, string fileName)
    {
        try
        {
            return JsonSerializer.Deserialize(json, typeInfo)
                ?? throw new CatalogFormatException($"{fileName} is null.");
        }
        catch (JsonException ex)
        {
            throw new CatalogFormatException($"{fileName} is malformed: {ex.Message}", ex);
        }
    }
}
