using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Environment profile of a deployment.</summary>
public enum DeploymentEnvironment
{
    /// <summary>Development.</summary>
    [JsonStringEnumMemberName("dev")]
    Dev,

    /// <summary>Production.</summary>
    [JsonStringEnumMemberName("prod")]
    Prod,
}
