using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>What a pipeline stage does.</summary>
public enum PipelineStageKind
{
    /// <summary>Restores and compiles.</summary>
    [JsonStringEnumMemberName("build")]
    Build,

    /// <summary>Runs tests.</summary>
    [JsonStringEnumMemberName("test")]
    Test,

    /// <summary>Checks dependencies or code for known problems.</summary>
    [JsonStringEnumMemberName("scan")]
    Scan,

    /// <summary>Deploys to an environment.</summary>
    [JsonStringEnumMemberName("deploy")]
    Deploy,

    /// <summary>Anything else.</summary>
    [JsonStringEnumMemberName("custom")]
    Custom,
}
