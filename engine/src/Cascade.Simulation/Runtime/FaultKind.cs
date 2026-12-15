namespace Cascade.Simulation.Runtime;

/// <summary>Fault types as recorded in fault events. The numeric values are part of the batch format.</summary>
public enum FaultKind
{
    /// <summary>The component is down.</summary>
    Crash = 1,

    /// <summary>Latency is added to the component or connection.</summary>
    Latency = 2,

    /// <summary>Requests fail with a fixed probability.</summary>
    ErrorRate = 3,

    /// <summary>The connection loses everything sent over it.</summary>
    Partition = 4,

    /// <summary>Broker deliveries are delayed.</summary>
    BrokerDelay = 5,

    /// <summary>Database latency is multiplied.</summary>
    DatabaseSlowdown = 6,
}
