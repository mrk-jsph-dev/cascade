namespace Cascade.Simulation.Runtime;

/// <summary>Payload of a scheduled kernel event. <see cref="Target"/> holds the entity it concerns, if any.</summary>
internal readonly record struct PendingEvent(PendingKind Kind, int Index, int Token, object? Target);
