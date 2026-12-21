namespace Cascade.Simulation.Runtime;

internal enum NodeRole : byte
{
    TrafficSource,
    Gateway,
    Service,
    Worker,
    Broker,
    Database,
    Cache,
    External,

    // Described in the plan but not simulated: nothing is ever routed to it.
    Descriptive,
}
