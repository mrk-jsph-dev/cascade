using System.Text.Json.Serialization;

namespace Cascade.Generation.Templating;

/// <summary>Source-generated JSON metadata for string literals written by templates.</summary>
[JsonSerializable(typeof(string))]
internal sealed partial class TemplateJsonContext : JsonSerializerContext;
