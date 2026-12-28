using Cascade.Planning.Labels;
using Cascade.Planning.Readiness;

namespace Cascade.Planning.References;

/// <summary>
/// Whether Terraform files can be written for a design, for which components, and what they leave out.
/// Unlike the Bicep template they may cover part of a design, so a service outside the covered set is
/// listed instead of refusing. A covered service still has to be confirmed and complete.
/// </summary>
internal sealed record TerraformAssessment(ArtifactStatus Status, string Reason, IReadOnlyList<TerraformComponent> Components, IReadOnlyList<string> LeftOut)
{
    private const string AmazonMq = "aws-amazon-mq-rabbitmq";

    public static TerraformAssessment Of(CascadeDocument document)
    {
        Cascade.Model.Delivery delivery = document.Design.Delivery;
        if (delivery.Target is not { } target)
        {
            return Needs(delivery.Services.Count == 0 && delivery.Environments.Count == 0 && delivery.TargetDecision.Status == DecisionStatus.Unresolved
                ? "No deployment design yet. Set one up in Cloud design."
                : "Choose a deployment target in Cloud design.");
        }

        if (delivery.TargetDecision.Status != DecisionStatus.Confirmed)
        {
            return Needs("Confirm the deployment target in Cloud design.");
        }

        var components = new List<TerraformComponent>();
        var misfits = new List<string>();
        var unconfirmed = new List<string>();
        var noIngress = new List<string>();
        var uncovered = new List<string>();
        var undecided = new List<string>();
        var delegated = new List<string>();
        var shared = new List<string>();
        var gaps = new List<string>();
        IReadOnlyList<HostingResource> resources = HostingResource.Of(delivery);
        foreach (HostingResource resource in resources)
        {
            if (document.Nodes.FirstOrDefault(n => n.Id == resource.NodeId) is not { } node)
            {
                continue;
            }

            if (resource.Decision.Status == DecisionStatus.Delegated)
            {
                delegated.Add(node.Name);
            }
            else if (resource.Service.CustomService is { } custom)
            {
                uncovered.Add($"{custom} ({node.Name})");
            }
            else if (resource.MappingId is not { } mapping)
            {
                undecided.Add(node.Name);
            }
            else if (mapping == AmazonMq)
            {
                gaps.Add($"{node.Name} on Amazon MQ: the Terraform provider for AWS would keep its password as plain text in the state file.");
            }
            else if (QualifiedTerraform.Kind(mapping, node) is not { } kind)
            {
                uncovered.Add($"{CloudDesign.Entry(mapping)?.Label ?? mapping} ({node.Name})");
            }
            else if (!QualifiedTerraform.Fits(target, mapping, node))
            {
                misfits.Add(node.Name);
            }
            else if (resource.Service.NodeIds.Count > 1)
            {
                shared.Add(node.Name);
            }
            else if (resource.Decision.Status != DecisionStatus.Confirmed)
            {
                unconfirmed.Add(node.Name);
            }
            else if (QualifiedTerraform.IsContainer(kind) && resource.Ingress is null)
            {
                noIngress.Add(node.Name);
            }
            else if (Gap(kind, node, resource) is { } gap)
            {
                gaps.Add(gap);
            }
            else
            {
                components.Add(new TerraformComponent(node, resource, kind));
            }
        }

        if (misfits.Count > 0)
        {
            return Needs($"Choose hosting that fits {ReferenceArtifacts.Names(misfits)}.");
        }

        if (unconfirmed.Count > 0)
        {
            return Needs($"Confirm hosting for {ReferenceArtifacts.Names(unconfirmed)}.");
        }

        if (noIngress.Count > 0)
        {
            return Needs($"Choose ingress for {ReferenceArtifacts.Names(noIngress)}.");
        }

        if (components.Count == 0)
        {
            static TerraformAssessment Unsupported(string reason) => new(ArtifactStatus.Unsupported, reason, [], []);
            return uncovered.Count > 0 ? Unsupported($"The Terraform files cover {QualifiedTerraform.CoveredServices}, not {ReferenceArtifacts.Names(uncovered)}.")
                : gaps.Count > 0 ? Unsupported($"The Terraform files can describe nothing in this design. {gaps[0]}")
                : shared.Count > 0 ? Unsupported($"The Terraform files describe one component per service, but {ReferenceArtifacts.Names(shared)} share one.")
                : document.Nodes.Count == 0 ? Unsupported("The Terraform files cover services that run a part of a system. This design names no such parts.")
                : Needs("Choose hosting for at least one component.");
        }

        var hosted = resources.Select(r => r.NodeId).ToHashSet(StringComparer.Ordinal);
        // A mobile app runs on its users' phones, so no cloud service is missing for it.
        undecided.AddRange(document.Nodes.Where(n => n is not MobileAppNode && Cascade.Catalog.Resolution.HostingSemantics.Of(n) is not null && !hosted.Contains(n.Id)).Select(n => n.Name));
        var leftOut = new List<string>();
        AddList(leftOut, "Services the files do not cover", uncovered);
        AddList(leftOut, "Components without a chosen service", undecided);
        AddList(leftOut, "Hosting left to the coding agent", delegated);
        AddList(leftOut, "Components that share one service, which the files do not describe", shared);
        leftOut.AddRange(gaps);
        AddList(leftOut, "Cloud services that run no component of the design", [.. delivery.Services.Where(s => s.NodeIds.Count == 0).Select(s => CloudDesign.Name(document, s))]);
        if (delivery.Connections.Count > 0)
        {
            leftOut.Add("The connections between cloud services.");
        }

        if (delivery.Services.Any(s => s.Environments.Count > 0))
        {
            leftOut.Add("What differs per environment. The files are the same for each one; give each its own values and state.");
        }

        return new TerraformAssessment(ArtifactStatus.NeedsExternalValidation, ReferenceArtifacts.Available, components, leftOut);
    }

    private static TerraformAssessment Needs(string reason) => new(ArtifactStatus.NeedsConfiguration, reason, [], []);

    private static void AddList(List<string> leftOut, string what, List<string> names)
    {
        if (names.Count > 0)
        {
            leftOut.Add($"{what}: {string.Join(", ", names)}.");
        }
    }

    // A covered service that cannot do what the design asks of it.
    private static string? Gap(TerraformKind kind, Node node, HostingResource resource)
    {
        if (resource.Ingress == IngressExposure.None && (kind is TerraformKind.EcsExpress or TerraformKind.CloudRunService))
        {
            return $"{node.Name}: {(kind == TerraformKind.EcsExpress ? "ECS Express Mode" : "a Cloud Run service")} always has an HTTP address, and the design gives it none.";
        }

        if (node is BrokerNode broker)
        {
            if (broker.Spec.Channels.Count == 0)
            {
                return $"{node.Name}: it has no queue or topic to create.";
            }

            if (kind == TerraformKind.SqsQueues && broker.Spec.Channels.All(c => c.Type == ChannelType.Topic))
            {
                return $"{node.Name}: it has only topics, and Amazon SQS has queues only.";
            }
        }

        return null;
    }
}
