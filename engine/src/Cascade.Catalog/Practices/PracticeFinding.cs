namespace Cascade.Catalog.Practices;

/// <summary>A generated file that breaks a practice, or a required practice no file follows.</summary>
/// <param name="PracticeId">Practice key.</param>
/// <param name="Path">Offending file; null when a required pattern matched no file.</param>
/// <param name="Line">1-based line of the match; 0 when <paramref name="Path"/> is null.</param>
/// <param name="Message">Explanation.</param>
public sealed record PracticeFinding(string PracticeId, string? Path, int Line, string Message);
