namespace Cascade.Simulation.Runtime;

/// <summary>One replica of a service or worker: its busy workers and its FIFO of requests waiting for one.</summary>
internal sealed class Replica
{
    public int Busy { get; set; }

    public Queue<Invocation> Waiting { get; } = new();
}
