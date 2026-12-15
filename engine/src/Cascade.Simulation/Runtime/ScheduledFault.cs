using Cascade.Model;

namespace Cascade.Simulation.Runtime;

/// <summary>A scenario fault resolved to its target and its window in virtual microseconds.</summary>
internal sealed record ScheduledFault(Fault Model, FaultKind Kind, int Node, int Edge, long Start, long End);
