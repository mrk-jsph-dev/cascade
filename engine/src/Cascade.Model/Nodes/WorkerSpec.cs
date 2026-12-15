namespace Cascade.Model;

/// <summary>Settings of a worker.</summary>
public sealed record WorkerSpec
{
    /// <summary>Number of instances.</summary>
    public required int Replicas { get; init; }

    /// <summary>Messages processed at once per replica.</summary>
    public required int Concurrency { get; init; }

    /// <summary>Message-triggered operations.</summary>
    public required IReadOnlyList<Operation> Operations { get; init; }

    /// <summary>Policies for outbound calls.</summary>
    public required ResiliencePolicy Resilience { get; init; }
}
