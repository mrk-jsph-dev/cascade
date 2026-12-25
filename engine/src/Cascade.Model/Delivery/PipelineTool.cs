using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>The build tool a setup, build, test or audit step uses, which also names its language.</summary>
public enum PipelineTool
{
    /// <summary>npm, for Node.js.</summary>
    [JsonStringEnumMemberName("npm")]
    Npm,

    /// <summary>pnpm, for Node.js.</summary>
    [JsonStringEnumMemberName("pnpm")]
    Pnpm,

    /// <summary>pip, for Python.</summary>
    [JsonStringEnumMemberName("pip")]
    Pip,

    /// <summary>uv, for Python.</summary>
    [JsonStringEnumMemberName("uv")]
    Uv,

    /// <summary>Maven, for Java.</summary>
    [JsonStringEnumMemberName("maven")]
    Maven,

    /// <summary>Gradle, for Java.</summary>
    [JsonStringEnumMemberName("gradle")]
    Gradle,
}
