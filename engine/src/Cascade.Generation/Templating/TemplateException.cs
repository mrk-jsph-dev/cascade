namespace Cascade.Generation.Templating;

/// <summary>Thrown when an embedded template fails to parse.</summary>
/// <param name="templateId">Identifier of the failing template.</param>
/// <param name="details">Parser diagnostics.</param>
public sealed class TemplateException(string templateId, string details)
    : Exception($"Template '{templateId}' is invalid: {details}")
{
    /// <summary>Identifier of the failing template.</summary>
    public string TemplateId { get; } = templateId;
}
