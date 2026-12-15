namespace Cascade.Simulation.Runtime;

/// <summary>Number of failures with one reason.</summary>
/// <param name="Reason"><see cref="Kernel.FailureReason"/> value.</param>
/// <param name="Count">Occurrences.</param>
public sealed record FailureCount(int Reason, long Count);
