namespace Cascade.Model;

/// <summary>Settings of a worker. Only <see cref="Operations"/> is used; the other values are kept from older documents.</summary>
public sealed record WorkerSpec
{
    /// <summary>Number of instances.</summary>
    public int? Replicas { get; init; }

    /// <summary>Messages processed at once per replica.</summary>
    public int? Concurrency { get; init; }

    /// <summary>Message-triggered operations.</summary>
    public required IReadOnlyList<Operation> Operations { get; init; }

    /// <summary>Policies for outbound calls.</summary>
    public ResiliencePolicy? Resilience { get; init; }
}
