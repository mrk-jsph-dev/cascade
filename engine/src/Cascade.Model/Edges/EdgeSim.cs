namespace Cascade.Model;

/// <summary>Former simulation parameters, kept from older documents, of an edge.</summary>
public sealed record EdgeSim
{
    /// <summary>Added network latency, if any.</summary>
    public Distribution? NetworkLatency { get; init; }

    /// <summary>Probability that a request or message is lost, in [0, 1], if any.</summary>
    public double? DropProbability { get; init; }
}
