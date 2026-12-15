using Cascade.Model;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

/// <summary>
/// Run-time state of one component. One class serves every kind; members that do not apply to a
/// kind keep their defaults.
/// </summary>
internal sealed class NodeState
{
    public required int Index { get; init; }

    public required Node Model { get; init; }

    public required NodeRole Role { get; init; }

    /// <summary>The component's random stream; every stochastic decision it makes draws from it.</summary>
    public required Pcg32 Random { get; init; }

    public NodeMetrics Metrics { get; } = new();

    // Availability and active faults.

    public int CrashCount { get; set; }

    public bool Up => CrashCount == 0;

    /// <summary>Incremented when the component crashes, invalidating work that was in progress.</summary>
    public int Epoch { get; set; }

    public List<int> ActiveFaults { get; } = [];

    public long AddedLatencyMicros { get; set; }

    /// <summary>Error probability forced by an error-rate fault, or a negative value when none is active.</summary>
    public double ErrorOverride { get; set; } = -1;

    public double Slowdown { get; set; } = 1;

    public long BrokerDelayMicros { get; set; }

    // Simulation parameters.

    public SampledDistribution Latency { get; set; } = SampledDistribution.Zero;

    public SampledDistribution WriteLatency { get; set; } = SampledDistribution.Zero;

    public double ErrorProbability { get; set; }

    public double HitProbability { get; set; }

    // Gateways.

    public TokenBucket? RateLimit { get; set; }

    /// <summary>Outgoing HTTP connection towards each destination service, by service index.</summary>
    public Dictionary<int, int> Routes { get; } = [];

    // Services and workers.

    public Replica[] Replicas { get; set; } = [];

    public int Concurrency { get; set; }

    public int QueueCapacity { get; set; }

    public int NextReplica { get; set; }

    public OperationPlan[] Operations { get; set; } = [];

    public ResiliencePolicy? Resilience { get; set; }

    /// <summary>Invocations holding a worker. Removal swaps in the last element, which keeps order deterministic.</summary>
    public List<Invocation> Active { get; } = [];

    public List<ConsumerBinding> Bindings { get; } = [];

    public int NextSubscription { get; set; }

    public Queue<OutboxEntry> Outbox { get; } = new();

    public int OutboxInFlight { get; set; }

    public bool OutboxPollScheduled { get; set; }

    // Brokers.

    public ChannelState[] Channels { get; set; } = [];

    // Traffic sources: the HTTP connection requests leave over, and what they ask for.

    public int SourceEdge { get; set; } = -1;

    public int SourceDestination { get; set; } = -1;

    public int SourceOperation { get; set; } = -1;

    public double EffectiveErrorProbability => ErrorOverride >= 0 ? ErrorOverride : ErrorProbability;

    public string Name => Model.Name;
}
