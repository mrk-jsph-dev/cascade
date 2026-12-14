namespace Cascade.Generation.Packaging;

/// <summary>Thrown when a generated path could escape the extraction directory or is not portable.</summary>
/// <param name="path">The rejected path.</param>
/// <param name="reason">Which rule the path violates.</param>
public sealed class UnsafePathException(string path, string reason)
    : Exception($"Unsafe generated path '{path}': {reason}.")
{
    /// <summary>The rejected path.</summary>
    public string PathValue { get; } = path;

    /// <summary>Which rule the path violates.</summary>
    public string Reason { get; } = reason;
}
