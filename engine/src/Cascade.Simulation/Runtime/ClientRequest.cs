namespace Cascade.Simulation.Runtime;

/// <summary>A request sent by a traffic source, waiting for its end-to-end response.</summary>
internal sealed record ClientRequest(NodeState Source, int Correlation, long StartedAt);
