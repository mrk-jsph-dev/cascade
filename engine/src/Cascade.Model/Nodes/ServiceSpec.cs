namespace Cascade.Model;

/// <summary>Settings of a service.</summary>
public sealed record ServiceSpec
{
    /// <summary>Number of instances.</summary>
    public required int Replicas { get; init; }

    /// <summary>Requests processed at once per replica.</summary>
    public required int Concurrency { get; init; }

    /// <summary>Requests waiting per replica before new ones are rejected.</summary>
    public required int QueueCapacity { get; init; }

    /// <summary>Operations the service exposes.</summary>
    public required IReadOnlyList<Operation> Operations { get; init; }

    /// <summary>Policies for outbound calls.</summary>
    public required ResiliencePolicy Resilience { get; init; }
}
