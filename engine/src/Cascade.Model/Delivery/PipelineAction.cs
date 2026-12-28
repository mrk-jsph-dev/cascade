using System.Text.RegularExpressions;

namespace Cascade.Model;

/// <summary>
/// The step actions the engine treats specially. A step's action is the id of a practice in the
/// pipeline catalog, so a design can also name a practice that is not listed here.
/// </summary>
public static partial class PipelineAction
{
    /// <summary>Whether <paramref name="action"/> can be a practice id: words of lower-case letters and digits, joined by dots or hyphens.</summary>
    public static bool IsWellFormed(string action) => action.Length <= 64 && Id().IsMatch(action);

    [GeneratedRegex(@"\A[a-z][a-z0-9]*([.-][a-z0-9]+)*\z", RegexOptions.CultureInvariant)]
    private static partial Regex Id();

    /// <summary>Checks out the repository.</summary>
    public const string Checkout = "checkout";

    /// <summary>Installs the .NET SDK.</summary>
    public const string SetupDotnet = "setup-dotnet";

    /// <summary>Builds the .NET solution.</summary>
    public const string DotnetBuild = "dotnet-build";

    /// <summary>Runs the .NET tests.</summary>
    public const string DotnetTest = "dotnet-test";

    /// <summary>Lists NuGet packages with known vulnerabilities.</summary>
    public const string DependencyAudit = "dependency-audit";

    /// <summary>Installs the language runtime a <see cref="PipelineTool"/> needs.</summary>
    public const string SetupRuntime = "setup-runtime";

    /// <summary>Installs the dependencies and builds with a <see cref="PipelineTool"/>.</summary>
    public const string Build = "build";

    /// <summary>Runs the tests with a <see cref="PipelineTool"/>.</summary>
    public const string Test = "test";

    /// <summary>Checks a <see cref="PipelineTool"/>'s dependencies for known vulnerabilities.</summary>
    public const string Audit = "audit";

    /// <summary>Looks for passwords and keys in the code.</summary>
    public const string SecretScan = "secret-scan";

    /// <summary>Builds a container image.</summary>
    public const string ImageBuild = "image-build";

    /// <summary>Checks the packages in a container image for known vulnerabilities.</summary>
    public const string ImageScan = "image-scan";

    /// <summary>Lists the packages in a container image.</summary>
    public const string BillOfMaterials = "bill-of-materials";

    /// <summary>Sends a container image to a registry.</summary>
    public const string ImagePush = "image-push";

    /// <summary>Signs in to Azure with OpenID Connect.</summary>
    public const string AzureLogin = "azure-login";

    /// <summary>Signs in to AWS with OpenID Connect.</summary>
    public const string AwsLogin = "aws-login";

    /// <summary>Signs in to Google Cloud with OpenID Connect.</summary>
    public const string GcpLogin = "gcp-login";

    /// <summary>Deploys the infrastructure template.</summary>
    public const string DeployInfrastructure = "deploy-infrastructure";

    /// <summary>Moves a running component to a new container image.</summary>
    public const string DeployApp = "deploy-app";

    /// <summary>A custom command; Cascade does not verify it.</summary>
    public const string Run = "run";

    /// <summary>A step in the user's own words, without a command.</summary>
    public const string Other = "other";
}
