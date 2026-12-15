namespace Cascade.Simulation.Kernel;

/// <summary>One decoded row of the <see cref="EventLog"/>.</summary>
/// <param name="Time">Virtual time in microseconds since run start.</param>
/// <param name="Kind">Event type.</param>
/// <param name="Node">Index of the component the event happened at, or -1.</param>
/// <param name="Edge">Index of the connection involved, or -1.</param>
/// <param name="Correlation">Identifier shared by every event caused by the same originating request, or -1.</param>
/// <param name="Value">First kind-specific value (see <see cref="EventKind"/>).</param>
/// <param name="Detail">Second kind-specific value (see <see cref="EventKind"/>).</param>
public readonly record struct SimEventRecord(long Time, EventKind Kind, int Node, int Edge, int Correlation, int Value, int Detail);
