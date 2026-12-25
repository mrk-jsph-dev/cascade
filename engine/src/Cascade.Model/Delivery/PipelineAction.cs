using System.Text.Json.Serialization;

namespace Cascade.Model;

/// <summary>A pipeline step preset, or a custom command.</summary>
public enum PipelineAction
{
    /// <summary>Checks out the repository.</summary>
    [JsonStringEnumMemberName("checkout")]
    Checkout,

    /// <summary>Installs the .NET SDK.</summary>
    [JsonStringEnumMemberName("setup-dotnet")]
    SetupDotnet,

    /// <summary>Builds the .NET solution.</summary>
    [JsonStringEnumMemberName("dotnet-build")]
    DotnetBuild,

    /// <summary>Runs the .NET tests.</summary>
    [JsonStringEnumMemberName("dotnet-test")]
    DotnetTest,

    /// <summary>Lists NuGet packages with known vulnerabilities.</summary>
    [JsonStringEnumMemberName("dependency-audit")]
    DependencyAudit,

    /// <summary>Signs in to Azure with OpenID Connect.</summary>
    [JsonStringEnumMemberName("azure-login")]
    AzureLogin,

    /// <summary>Signs in to AWS with OpenID Connect.</summary>
    [JsonStringEnumMemberName("aws-login")]
    AwsLogin,

    /// <summary>Deploys the infrastructure template.</summary>
    [JsonStringEnumMemberName("deploy-infrastructure")]
    DeployInfrastructure,

    /// <summary>A custom command; Cascade does not verify it.</summary>
    [JsonStringEnumMemberName("run")]
    Run,
}
