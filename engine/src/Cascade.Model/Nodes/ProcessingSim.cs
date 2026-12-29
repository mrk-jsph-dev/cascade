namespace Cascade.Model;

/// <summary>Former simulation parameters, kept from older documents, of services and workers.</summary>
public sealed record ProcessingSim
{
    /// <summary>Time a worker spends on one request, excluding downstream calls.</summary>
    public required Distribution ProcessingTime { get; init; }

    /// <summary>Probability that processing fails, in [0, 1].</summary>
    public required double ErrorProbability { get; init; }
}
