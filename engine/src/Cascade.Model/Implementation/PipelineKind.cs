using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>Kind of generated deployment pipeline.</summary>
public enum PipelineKind
{
    /// <summary>GitHub Actions authenticating to the cloud with OIDC.</summary>
    [JsonStringEnumMemberName("github-actions-oidc")]
    GitHubActionsOidc,
}
