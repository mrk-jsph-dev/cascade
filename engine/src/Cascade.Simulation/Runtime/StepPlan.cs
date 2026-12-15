namespace Cascade.Simulation.Runtime;

/// <summary>An operation step resolved to indices.</summary>
/// <param name="Kind">What the step does.</param>
/// <param name="Edge">Connection the step uses.</param>
/// <param name="Write">For queries: whether it writes.</param>
/// <param name="TargetOperation">For calls to a service: index of the called operation, else -1.</param>
/// <param name="SkipTo">For cache reads: the step to continue at on a hit.</param>
internal sealed record StepPlan(StepKind Kind, int Edge, bool Write, int TargetOperation, int SkipTo);
