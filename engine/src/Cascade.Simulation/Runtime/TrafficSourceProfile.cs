namespace Cascade.Simulation.Runtime;

/// <summary>A scenario traffic profile bound to its source component.</summary>
internal sealed record TrafficSourceProfile(NodeState Source, ArrivalSchedule Schedule);
