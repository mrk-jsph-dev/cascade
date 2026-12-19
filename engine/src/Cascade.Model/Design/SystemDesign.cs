namespace Cascade.Model;

/// <summary>System-level technical intent.</summary>
public sealed record SystemDesign
{
    /// <summary>Provenance of the document's top-level style.</summary>
    public required Decision StyleDecision { get; init; }

    /// <summary>Short description of the system's technical shape.</summary>
    public required string Summary { get; init; }
}
