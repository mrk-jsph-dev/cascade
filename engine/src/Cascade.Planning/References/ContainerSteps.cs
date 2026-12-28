using Cascade.Planning.Labels;

namespace Cascade.Planning.References;

/// <summary>How a deployment moves a running component to a new image.</summary>
internal enum AppHost
{
    ContainerApp,
    EcsService,
    CloudRunService,
}

/// <summary>
/// The names that image and deployment steps use, and the service a component is deployed to. An
/// image is tagged with the commit, so every stage of a run means the same one without passing
/// anything between them.
/// </summary>
internal static class ContainerSteps
{
    private static readonly Dictionary<string, (AppHost Host, DeliveryTarget Target)> Hosts = new(StringComparer.Ordinal)
    {
        ["azure-container-apps"] = (AppHost.ContainerApp, DeliveryTarget.Azure),
        ["azure-container-apps-yarp"] = (AppHost.ContainerApp, DeliveryTarget.Azure),
        ["aws-ecs-fargate"] = (AppHost.EcsService, DeliveryTarget.Aws),
        ["aws-ecs-yarp-alb"] = (AppHost.EcsService, DeliveryTarget.Aws),
        ["gcp-cloud-run"] = (AppHost.CloudRunService, DeliveryTarget.Gcp),
        ["gcp-cloud-run-yarp"] = (AppHost.CloudRunService, DeliveryTarget.Gcp),
    };

    /// <summary>Whether the step works on the image of a component.</summary>
    public static bool UsesImage(string action) =>
        action is PipelineAction.ImageBuild or PipelineAction.ImageScan or PipelineAction.BillOfMaterials or PipelineAction.ImagePush or PipelineAction.DeployApp;

    /// <summary>
    /// The start of the variable names for a step's component, such as <c>ORDER_API_</c>. Empty for a
    /// step without one, which no component's prefix can be.
    /// </summary>
    public static string Prefix(CascadeDocument document, PipelineStep step)
    {
        if (document.Nodes.FirstOrDefault(n => n.Id == step.NodeId) is not { } node)
        {
            return string.Empty;
        }

        // A document given to the CLI is not checked against the schema, so a slug can hold anything.
        string name = string.Concat(node.Slug.ToUpperInvariant().Select(c => char.IsAsciiLetterOrDigit(c) ? c : '_')) + "_";
        // GitHub reserves this start for its own variables.
        return name.StartsWith("GITHUB_", StringComparison.Ordinal) ? "APP_" + name : name;
    }

    /// <summary>Where the step's component runs, when a ready-made step can deploy to it; otherwise why not.</summary>
    public static (AppHost? Host, string? Gap) HostOf(CascadeDocument document, PipelineStep step)
    {
        if (document.Nodes.FirstOrDefault(n => n.Id == step.NodeId) is not { } node)
        {
            return (null, "it does not name a component");
        }

        Cascade.Model.Delivery delivery = document.Design.Delivery;
        CloudService? service = delivery.Services.FirstOrDefault(s => s.NodeIds.Contains(node.Id));
        if (service?.Decision.Status != DecisionStatus.Confirmed || delivery.TargetDecision.Status != DecisionStatus.Confirmed)
        {
            return (null, "the cloud service its component runs on is not confirmed");
        }

        return service.MappingId is { } id && Hosts.TryGetValue(id, out (AppHost Host, DeliveryTarget Target) known) && known.Target == delivery.Target
            ? (known.Host, null)
            : (null, $"there is no ready-made step for {CloudDesign.ServiceLabel(service.CustomService, service.MappingId)}");
    }

    /// <summary>The sign-in step of a cloud.</summary>
    public static string Login(DeliveryTarget target) => target switch
    {
        DeliveryTarget.Azure => PipelineAction.AzureLogin,
        DeliveryTarget.Aws => PipelineAction.AwsLogin,
        DeliveryTarget.Gcp => PipelineAction.GcpLogin,
        _ => throw new ArgumentOutOfRangeException(nameof(target)),
    };
}
