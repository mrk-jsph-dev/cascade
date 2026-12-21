namespace Cascade.Packaging;

/// <summary>Thrown when archive output exceeds a configured size or file-count limit.</summary>
/// <param name="message">Description of the exceeded limit.</param>
public sealed class ArchiveLimitException(string message) : Exception(message);
