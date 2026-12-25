namespace Cascade.Catalog.Resolution;

/// <summary>A recorded choice that does not fit its component.</summary>
/// <param name="NodeIndex">Index of the component in the document.</param>
/// <param name="TechnologyIndex">Index of the technology choice, or null when the misfit is not one choice.</param>
/// <param name="ResourceIndex">Index of the hosting entry, or null when the misfit is not hosting.</param>
/// <param name="Message">What does not fit and why, naming the component as the designer did.</param>
public sealed record TechnologyMisfit(int NodeIndex, int? TechnologyIndex, int? ResourceIndex, string Message);
