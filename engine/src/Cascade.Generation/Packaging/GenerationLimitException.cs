namespace Cascade.Generation.Packaging;

/// <summary>Thrown when generated output exceeds a configured size or file-count limit.</summary>
/// <param name="message">Description of the exceeded limit.</param>
public sealed class GenerationLimitException(string message) : Exception(message);
