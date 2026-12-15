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
}
