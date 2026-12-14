namespace Cascade.Simulation.Kernel;

/// <summary>One decoded row of the <see cref="EventLog"/>.</summary>
/// <param name="Time">Virtual time in microseconds since run start.</param>
/// <param name="Kind">Event type.</param>
/// <param name="Node">Index of the component that emitted the event.</param>
/// <param name="Correlation">Identifier shared by every event caused by the same originating request.</param>
/// <param name="Attribute">Kind-specific value, such as replica index or delivery attempt.</param>
public readonly record struct SimEventRecord(long Time, EventKind Kind, int Node, int Correlation, int Attribute);
