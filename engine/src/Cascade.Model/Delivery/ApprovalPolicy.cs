using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Whether deployments to an environment wait for a person.</summary>
public enum ApprovalPolicy
{
    /// <summary>Deployments proceed without approval.</summary>
    [JsonStringEnumMemberName("none")]
    None,

    /// <summary>A person approves each deployment.</summary>
    [JsonStringEnumMemberName("manual")]
    Manual,
}
