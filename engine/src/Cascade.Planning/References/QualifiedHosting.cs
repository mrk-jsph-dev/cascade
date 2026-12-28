using Cascade.Catalog;
using Cascade.Catalog.Data;
using Cascade.Catalog.Resolution;

namespace Cascade.Planning.References;

/// <summary>Azure services the Bicep reference template is qualified for.</summary>
internal enum HostingKind
{
    ContainerApp,
    PostgreSqlFlexibleServer,
    ServiceBusNamespace,
}

/// <summary>
/// The qualified reference set: which provider-catalog mappings the Bicep template emits, the API
/// version of each resource type, and the pinned actions the workflow uses. Every value was checked
/// against the resource types bundled with Bicep CLI 0.49.2 (`bicep build` and `bicep lint` with
/// `use-recent-api-versions`) and the actions' release tags.
/// Changing one means re-running engine/scripts/verify-delivery.sh.
/// </summary>
internal static class QualifiedHosting
{
    public const string ContainerAppsApiVersion = "2026-07-01";
    public const string LogAnalyticsApiVersion = "2026-03-01";
    public const string PostgreSqlApiVersion = "2025-08-01";
    public const string ServiceBusApiVersion = "2026-01-01";

    public const string CheckoutAction = "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1";
    public const string SetupDotnetAction = "actions/setup-dotnet@0f4a354dd5547a28c70b7853dbd95d5b67886e73 # v6.1.0";
    public const string SetupNodeAction = "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0";
    public const string SetupPnpmAction = "pnpm/setup@731dfb6463bbd11c11fd0ee11fe00ed0e36d48a1 # v3.2.0";
    public const string SetupPythonAction = "actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 # v7.1.0";
    public const string SetupUvAction = "astral-sh/setup-uv@36300bab3f61b84e19f32b6bd26b7897f3c7e951 # v10.4.2";
    public const string SetupJavaAction = "actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880 # v6.3.0";

    /// <summary>OSV-Scanner's own image, by digest. Its GitHub action asks not to be used directly as a step.</summary>
    public const string OsvScannerImage = "ghcr.io/google/osv-scanner:v2.8.1@sha256:d643fe87a1690564aad3675d994a2b602b03ac8284f54ee832b2222d0c0c2612";

    /// <summary>Gitleaks' own image, by digest.</summary>
    public const string GitleaksImage = "ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f";

    /// <summary>Syft's own image, by digest.</summary>
    public const string SyftImage = "ghcr.io/anchore/syft:v1.58.0@sha256:1be4f32a53fdf0e20751603b88a26853044648089a017cc5cad7f5778a9fda03";

    public const string UploadArtifactAction = "actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2";

    public const string EcsRenderAction = "aws-actions/amazon-ecs-render-task-definition@312c0ac6c469114106a46ec75c89d84f232c0ddc # v1.9.2";

    public const string EcsDeployAction = "aws-actions/amazon-ecs-deploy-task-definition@9063232df05ea8445e5f7a43715a5e9b8a5cfa9f # v2.6.5";

    public const string AzureLoginAction = "azure/login@dd104cccd42cbd608de2c6d3d0c5822097a29b4e # v3.1.1";

    public const string AwsLoginAction = "aws-actions/configure-aws-credentials@789683517d297d8e6dae7a179e3ab5483a61a739 # v6.3.3";

    public const string GcpLoginAction = "google-github-actions/auth@9f7340860df7cdfaba9f643d21e26ff0024a5e77 # v3.1.0";

    /// <summary>The SDK band the setup step installs; Cascade's .NET catalog targets .NET 10.</summary>
    public const string DotnetVersion = "10.0.x";

    /// <summary>The JDK vendor the Java setup step installs; the catalog's Java support dates are for its builds.</summary>
    public const string JavaDistribution = "corretto";

    // Must match the id of the deploy step in the catalog's deploySteps lists.
    private const string DeployStep = "deploy-infrastructure";

    private static readonly Dictionary<string, HostingKind> Kinds = new(StringComparer.Ordinal)
    {
        ["azure-container-apps"] = HostingKind.ContainerApp,
        ["azure-container-apps-yarp"] = HostingKind.ContainerApp,
        ["azure-postgresql-flexible"] = HostingKind.PostgreSqlFlexibleServer,
        ["azure-service-bus"] = HostingKind.ServiceBusNamespace,
    };

    /// <summary>Provider-catalog mapping ids the template covers, in ordinal order.</summary>
    public static IEnumerable<string> MappingIds => Kinds.Keys.Order(StringComparer.Ordinal);

    /// <summary>The qualified kind of <paramref name="mappingId"/>, or null when the template does not cover it.</summary>
    public static HostingKind? Kind(string mappingId) => Kinds.TryGetValue(mappingId, out HostingKind kind) ? kind : null;

    /// <summary>Names of the services the template covers, for reasons shown to the user.</summary>
    public const string CoveredServices = "Container Apps, Azure Database for PostgreSQL Flexible Server and Service Bus";

    /// <summary>The catalog mapping of <paramref name="target"/> with this id, or null.</summary>
    public static ProviderMapping? Mapping(DeliveryTarget target, string mappingId) =>
        Target(target)?.Mappings.FirstOrDefault(m => m.MappingId == mappingId);

    /// <summary>
    /// The catalog mapping with this id offered for <paramref name="node"/>'s semantics, or null. One
    /// mapping id can serve several semantics (Container Apps hosts services and workers).
    /// </summary>
    public static ProviderMapping? MappingFor(DeliveryTarget target, string mappingId, Node node) =>
        HostingSemantics.Of(node) is { } semantics ? Target(target)?.Find(semantics, mappingId) : null;

    /// <summary>Whether a deploy stage for <paramref name="target"/> needs the designer's own command, because no ready-made step deploys to it.</summary>
    public static bool NeedsDeployCommand(DeliveryTarget? target) =>
        target is { } chosen && Target(chosen)?.DeploySteps is { } steps && !steps.Contains(DeployStep, StringComparer.Ordinal);

    /// <summary>The catalog entry of <paramref name="target"/>, or null.</summary>
    public static DeploymentTargetEntry? Target(DeliveryTarget target) => CatalogSet.Embedded.Providers.FindTarget(HostingFit.TargetId(target));
}
