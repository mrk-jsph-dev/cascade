namespace Cascade.Planning.Readiness;

/// <summary>The canvas element an open item belongs to, when it is one.</summary>
public sealed record OpenItemTarget
{
    /// <summary>Component id.</summary>
    public string? NodeId { get; init; }

    /// <summary>Connection id.</summary>
    public string? EdgeId { get; init; }

    /// <summary>Cloud service id, for a service that does not run exactly one component.</summary>
    public string? ServiceId { get; init; }

    /// <summary>Id of a drawn box without a type.</summary>
    public string? AnnotationId { get; init; }
}
