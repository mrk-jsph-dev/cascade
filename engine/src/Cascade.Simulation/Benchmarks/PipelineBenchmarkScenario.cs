using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Benchmarks;

/// <summary>Parameters of a <see cref="PipelineBenchmark"/> run. Durations are in microseconds.</summary>
public sealed record PipelineBenchmarkScenario
{
    /// <summary>Seed for every random stream in the run.</summary>
    public uint Seed { get; init; } = 42;

    /// <summary>Simulated time span; arrivals after it are not scheduled.</summary>
    public long DurationMicros { get; init; } = 300_000_000;

    /// <summary>Mean Poisson arrival rate at the service.</summary>
    public double ArrivalsPerSecond { get; init; } = 500;

    /// <summary>Number of service replicas, selected round-robin per request.</summary>
    public int Replicas { get; init; } = 2;

    /// <summary>Concurrent workers per replica.</summary>
    public int WorkersPerReplica { get; init; } = 10;

    /// <summary>Waiting requests a replica holds when all workers are busy; further arrivals are rejected.</summary>
    public int QueueCapacity { get; init; } = 200;

    /// <summary>Mean of the exponential service time.</summary>
    public double ServiceMeanMicros { get; init; } = 15_000;

    /// <summary>Probability that a processed request fails instead of publishing.</summary>
    public double ServiceFailureProbability { get; init; } = 0.02;

    /// <summary>Concurrent consumer workers draining the broker queue.</summary>
    public int ConsumerWorkers { get; init; } = 8;

    /// <summary>Mean of the exponential consumer processing time.</summary>
    public double ConsumerMeanMicros { get; init; } = 12_000;

    /// <summary>Probability that a consumption attempt is negatively acknowledged.</summary>
    public double ConsumerFailureProbability { get; init; } = 0.05;

    /// <summary>Delivery attempts before a message is dead-lettered.</summary>
    public int MaxDeliveries { get; init; } = 3;

    /// <summary>Budget of kernel events; the run stops with <see cref="RunStatus.EventLimitReached"/> when exhausted.</summary>
    public long MaxEvents { get; init; } = 500_000;

    /// <summary>Bound on simultaneously pending kernel events.</summary>
    public int MaxPendingEvents { get; init; } = 1_000_000;

    /// <summary>Throws <see cref="ArgumentOutOfRangeException"/> for any out-of-range parameter.</summary>
    public void Validate()
    {
        ArgumentOutOfRangeException.ThrowIfLessThanOrEqual(DurationMicros, 0);
        ArgumentOutOfRangeException.ThrowIfLessThanOrEqual(ArrivalsPerSecond, 0);
        ArgumentOutOfRangeException.ThrowIfLessThan(Replicas, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(WorkersPerReplica, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(QueueCapacity, 0);
        ArgumentOutOfRangeException.ThrowIfLessThan(ConsumerWorkers, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(MaxDeliveries, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(MaxEvents, 1);
        ArgumentOutOfRangeException.ThrowIfLessThan(MaxPendingEvents, 1024);
        EnsureProbability(ServiceFailureProbability, nameof(ServiceFailureProbability));
        EnsureProbability(ConsumerFailureProbability, nameof(ConsumerFailureProbability));
    }

    private static void EnsureProbability(double value, string name)
    {
        if (value is < 0 or > 1 || double.IsNaN(value))
        {
            throw new ArgumentOutOfRangeException(name, value, "Probability must be within [0, 1].");
        }
    }
}
