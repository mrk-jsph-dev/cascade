using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Cloud a delivery design deploys to.</summary>
public enum DeliveryTarget
{
    /// <summary>Microsoft Azure.</summary>
    [JsonStringEnumMemberName("azure")]
    Azure,

    /// <summary>Amazon Web Services.</summary>
    [JsonStringEnumMemberName("aws")]
    Aws,

    /// <summary>Google Cloud.</summary>
    [JsonStringEnumMemberName("gcp")]
    Gcp,
}
