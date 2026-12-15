namespace Cascade.Generation.Compatibility;

/// <summary>Which tested profiles cover a component's effective options.</summary>
/// <param name="NodeId">Component.</param>
/// <param name="ProfileIds">Tested profiles whose options agree on every category relevant to the component.</param>
public sealed record ProfileMatch(string NodeId, IReadOnlyList<string> ProfileIds);
