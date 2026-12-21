using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>CI/CD platform of a pipeline design.</summary>
public enum PipelinePlatform
{
    /// <summary>GitHub Actions.</summary>
    [JsonStringEnumMemberName("github-actions")]
    GitHubActions,
}
