using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Where generated infrastructure targets.</summary>
public enum DeploymentTarget
{
    /// <summary>Docker Compose on a developer machine.</summary>
    [JsonStringEnumMemberName("local")]
    Local,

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
