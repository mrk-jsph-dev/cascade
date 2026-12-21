using Cascade.Planning.Labels;
using Cascade.Planning.Readiness;
using Cascade.Planning.References;
using static System.FormattableString;
using M = Cascade.Planning.Package.MarkdownText;

namespace Cascade.Planning.Package;

/// <summary>The deployment and pipeline documents, written only when the design records delivery intent.</summary>
internal sealed partial class PlanDocuments
{
    private Cascade.Model.Delivery DeliveryDesign => _design.Delivery;

    private bool HasDeployment() =>
        DeliveryDesign.TargetDecision.Status != DecisionStatus.Unresolved || DeliveryDesign.Environments.Count > 0 || DeliveryDesign.Resources.Count > 0;

    private bool HasPipeline() =>
        DeliveryDesign.Pipeline.PlatformDecision.Status != DecisionStatus.Unresolved || DeliveryDesign.Pipeline.Stages.Count > 0;

    private string WriteDeployment()
    {
        Cascade.Model.Delivery delivery = DeliveryDesign;
        var md = new M().Heading(1, "Deployment")
            .Paragraph("Deployment intent to plan from. Cascade did not deploy anything. Resource names, sizes, network access and credentials are for the plan to settle with the user.")
            .Heading(2, "Target")
            .Bullet($"Target: {(delivery.Target is { } target ? PlanLabels.Target(target) : "Not chosen")} ({DecisionText.Status(delivery.TargetDecision)})");
        if (DecisionText.Rationale(delivery.TargetDecision) is { } rationale)
        {
            md.Bullet(rationale);
        }

        md.Line().Heading(2, "Environments");
        if (delivery.Environments.Count == 0)
        {
            md.Paragraph("No environments recorded.");
        }
        else
        {
            md.Line("| Environment | Purpose | Deployments |").Line("|---|---|---|");
            foreach (DeliveryEnvironment environment in delivery.Environments)
            {
                md.Line($"| {M.Text(environment.Name)} ({M.Id(environment.Id)}) | {PlanLabels.Environment(environment.Kind)} | {PlanLabels.Approval(environment.Approval)} |");
            }

            md.Line();
        }

        md.Heading(2, "Hosting");
        if (delivery.Resources.Count == 0)
        {
            md.Paragraph("No hosting recorded.");
        }
        else
        {
            md.Line("| Component | Hosting | Decision | Replicas | Ingress |").Line("|---|---|---|---|---|");
            foreach (HostingResource resource in delivery.Resources)
            {
                string hosting = resource.MappingId is not { } mappingId
                    ? "Not chosen"
                    : delivery.Target is { } t && QualifiedHosting.Mapping(t, mappingId) is { } mapping ? mapping.Label : M.Id(mappingId);
                string replicas = resource.Scaling is { } scaling ? Invariant($"{scaling.MinReplicas} to {scaling.MaxReplicas}") : "Not set";
                string ingress = resource.Ingress is { } exposure ? PlanLabels.Ingress(exposure) : "Not set";
                md.Line($"| {NodeName(resource.NodeId)} | {hosting} | {DecisionText.Status(resource.Decision)} | {replicas} | {ingress} |");
            }

            md.Line();
        }

        var hosted = new HashSet<string>(delivery.Resources.Select(r => r.NodeId), StringComparer.Ordinal);
        string[] unmapped = [.. document.Nodes.Where(n => QualifiedHosting.Semantics(n) is not null && !hosted.Contains(n.Id)).Select(n => NodeName(n.Id))];
        if (unmapped.Length > 0)
        {
            md.Heading(2, "Components without hosting")
                .Paragraph($"The design records no hosting for {string.Join(", ", unmapped)}. Treat it as not decided and raise it with the user.");
        }

        return md.ToString();
    }

    private string WritePipeline()
    {
        Cascade.Model.Delivery delivery = DeliveryDesign;
        PipelineDesign pipeline = delivery.Pipeline;
        var md = new M().Heading(1, "Pipeline")
            .Paragraph("CI/CD intent to plan from. Cascade did not run it. Adapt stages, commands and paths to the repository.")
            .Heading(2, "Platform")
            .Bullet($"Platform: {(pipeline.Platform is { } platform ? PlanLabels.Platform(platform) : "Not chosen")} ({DecisionText.Status(pipeline.PlatformDecision)})");
        if (DecisionText.Rationale(pipeline.PlatformDecision) is { } rationale)
        {
            md.Bullet(rationale);
        }

        md.Line().Heading(2, "Stages");
        if (pipeline.Stages.Count == 0)
        {
            md.Paragraph("No stages recorded.");
            return md.ToString();
        }

        foreach (PipelineStage stage in pipeline.Stages)
        {
            md.Heading(3, $"{M.Text(stage.Name)} ({M.Id(stage.Id)})")
                .Bullet($"Kind: {PlanLabels.StageKind(stage.Kind)}")
                .Bullet($"Waits for: {(stage.DependsOn.Count == 0 ? "nothing" : string.Join(", ", stage.DependsOn.Select(StageName)))}");
            if (stage.EnvironmentId is { } environmentId)
            {
                md.Bullet($"Environment: {EnvironmentName(environmentId)}");
            }

            if (stage.Steps.Count == 0)
            {
                md.Bullet("Steps: none recorded");
            }
            else
            {
                md.Bullet("Steps:");
                for (int i = 0; i < stage.Steps.Count; i++)
                {
                    PipelineStep step = stage.Steps[i];
                    string label = step.Name is { } name ? $"{M.Text(name)} ({PlanLabels.StepAction(step.Action)})" : PlanLabels.StepAction(step.Action);
                    string command = step.Action == PipelineAction.Run && step.Command is { } c ? $": {M.Text(c)} (the user's command; not verified by Cascade)" : string.Empty;
                    md.Line(Invariant($"  {i + 1}. {label}{command}"));
                }
            }

            md.Line();
        }

        return md.ToString();
    }

    private string StageName(string id) =>
        DeliveryDesign.Pipeline.Stages.FirstOrDefault(s => s.Id == id) is { } stage ? $"{M.Text(stage.Name)} ({M.Id(id)})" : M.Id(id);

    private string EnvironmentName(string id) =>
        DeliveryDesign.Environments.FirstOrDefault(e => e.Id == id) is { } environment
            ? $"{M.Text(environment.Name)} ({PlanLabels.Environment(environment.Kind)}; {PlanLabels.Approval(environment.Approval)})"
            : M.Id(id);

    private static string ArtifactLine(ReferenceArtifact artifact) => artifact switch
    {
        { Included: true } => $"{artifact.Label}: included, see [{ReferenceArtifacts.ReadmePath}]({ReferenceArtifacts.ReadmePath}). Cascade has not deployed or run it.",
        { Status: ArtifactStatus.NeedsExternalValidation } => $"{artifact.Label}: available for this design, not included in this export.",
        _ => $"{artifact.Label}: not included. {artifact.Reason}",
    };

    // Same keys and order as the readiness open items for delivery.
    private IEnumerable<string> DelegatedDeliveryKeys()
    {
        Cascade.Model.Delivery delivery = DeliveryDesign;
        if (!PlanReadiness.DeliveryInUse(delivery))
        {
            yield break;
        }

        if (delivery.TargetDecision.Status == DecisionStatus.Delegated)
        {
            yield return "delivery:target";
        }

        foreach (HostingResource resource in delivery.Resources.Where(r => r.Decision.Status == DecisionStatus.Delegated))
        {
            yield return $"hosting:{resource.NodeId}";
        }

        if (delivery.Pipeline.PlatformDecision.Status == DecisionStatus.Delegated)
        {
            yield return "delivery:pipeline";
        }
    }
}
