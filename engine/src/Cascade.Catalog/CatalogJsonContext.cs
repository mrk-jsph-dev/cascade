using System.Text.Json.Serialization;
using Cascade.Catalog.Data;
using Cascade.Catalog.Practices;

namespace Cascade.Catalog;

/// <summary>Source-generated JSON metadata for the catalog files (camel-case, string enums, strict members).</summary>
[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    RespectRequiredConstructorParameters = true,
    RespectNullableAnnotations = true,
    ReadCommentHandling = System.Text.Json.JsonCommentHandling.Disallow,
    UseStringEnumConverter = true)]
[JsonSerializable(typeof(DependencyCatalog))]
[JsonSerializable(typeof(ProviderCatalog))]
[JsonSerializable(typeof(PracticesBaseline))]
[JsonSerializable(typeof(PipelineCatalog))]
public sealed partial class CatalogJsonContext : JsonSerializerContext;
