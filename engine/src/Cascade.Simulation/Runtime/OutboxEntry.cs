namespace Cascade.Simulation.Runtime;

/// <summary>A message committed to a component's outbox table, waiting for the dispatcher to publish it.</summary>
internal sealed record OutboxEntry(NodeState Node, int MessageId, int Correlation, int Edge, long StoredAt);
