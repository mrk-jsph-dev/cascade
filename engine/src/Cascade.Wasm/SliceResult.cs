namespace Cascade.Wasm;

/// <summary>Progress snapshot returned after each time-boxed slice.</summary>
/// <param name="Status"><see cref="Cascade.Simulation.Kernel.RunStatus"/> name after the slice.</param>
/// <param name="ProcessedEvents">Cumulative kernel events handled.</param>
/// <param name="LoggedEvents">Cumulative records in the event log.</param>
/// <param name="VirtualTimeMicros">Virtual time reached.</param>
public sealed record SliceResult(string Status, long ProcessedEvents, int LoggedEvents, long VirtualTimeMicros);
