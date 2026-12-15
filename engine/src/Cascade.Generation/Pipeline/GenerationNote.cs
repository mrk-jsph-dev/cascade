namespace Cascade.Generation.Pipeline;

/// <summary>
/// Something generation changed or left out to produce a project that builds, for example a
/// circuit-breaker window raised to Polly's minimum. Shown with the export's limitations.
/// </summary>
/// <param name="Message">Explanation naming the component and values.</param>
/// <param name="NodeId">Affected component, if any.</param>
public sealed record GenerationNote(string Message, string? NodeId);
