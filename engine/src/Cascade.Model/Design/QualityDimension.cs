using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>A non-functional quality dimension.</summary>
public enum QualityDimension
{
    /// <summary>Availability, fault tolerance and recovery.</summary>
    [JsonStringEnumMemberName("reliability")]
    Reliability,

    /// <summary>Confidentiality, integrity and access control.</summary>
    [JsonStringEnumMemberName("security")]
    Security,

    /// <summary>Ability to understand behavior from telemetry.</summary>
    [JsonStringEnumMemberName("observability")]
    Observability,

    /// <summary>Latency, throughput and scaling.</summary>
    [JsonStringEnumMemberName("performance-scaling")]
    PerformanceScaling,

    /// <summary>Correctness and consistency of data.</summary>
    [JsonStringEnumMemberName("data-integrity")]
    DataIntegrity,

    /// <summary>Ease of change and of verification.</summary>
    [JsonStringEnumMemberName("maintainability-testability")]
    MaintainabilityTestability,

    /// <summary>Operational effort and cost constraints.</summary>
    [JsonStringEnumMemberName("operations-cost")]
    OperationsCost,
}
