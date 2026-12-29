namespace Cascade.Model;

/// <summary>Settings of a service. Only <see cref="Operations"/> is used; the other values are kept from older documents.</summary>
public sealed record ServiceSpec
{
    /// <summary>Number of instances.</summary>
    public int? Replicas { get; init; }

    /// <summary>Requests processed at once per replica.</summary>
    public int? Concurrency { get; init; }

    /// <summary>Requests waiting per replica before new ones are rejected.</summary>
    public int? QueueCapacity { get; init; }

    /// <summary>Operations the service exposes.</summary>
    public required IReadOnlyList<Operation> Operations { get; init; }

    /// <summary>Policies for outbound calls.</summary>
    public ResiliencePolicy? Resilience { get; init; }
}
