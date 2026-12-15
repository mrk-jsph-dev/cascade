using Cascade.Model;

namespace Cascade.Simulation.Runtime;

/// <summary>An operation resolved to indices.</summary>
/// <param name="Index">Position in the component's operation list.</param>
/// <param name="Model">The operation as written in the document.</param>
/// <param name="IsHttp">Whether HTTP requests trigger it (otherwise messages do).</param>
/// <param name="Steps">Its steps, in order.</param>
internal sealed record OperationPlan(int Index, Operation Model, bool IsHttp, StepPlan[] Steps);
