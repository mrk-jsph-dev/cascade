using Cascade.Catalog;
using Cascade.Catalog.Data;
using Cascade.Catalog.Resolution;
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
            .Paragraph("Where the system should run. Nothing has been deployed. Resource names, sizes, network access and credentials still need to be settled.")
            .Heading(2, "Target")
            .Bullet($"Target: {(delivery.Target is { } target ? $"{PlanLabels.Target(target)} ({DecisionText.Status(delivery.TargetDecision)})" : DecisionText.Status(delivery.TargetDecision, chosen: false))}");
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
                md.Line($"| {M.Text(environment.Name)} | {PlanLabels.Environment(environment.Kind)} | {PlanLabels.Approval(environment.Approval)} |");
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
            md.Line("| Component | Hosting | Status | Copies | Reachable from |").Line("|---|---|---|---|---|");
            foreach (HostingResource resource in delivery.Resources)
            {
                string hosting = resource.MappingId is not { } mappingId
                    ? "Not chosen"
                    : delivery.Target is { } t && QualifiedHosting.Mapping(t, mappingId) is { } mapping ? mapping.Label : M.Id(mappingId);
                string replicas = resource.Scaling is { } scaling ? Invariant($"{scaling.MinReplicas} to {scaling.MaxReplicas}") : "Not set";
                string ingress = resource.Ingress is { } exposure ? PlanLabels.Ingress(exposure) : "Not set";
                md.Line($"| {NodeName(resource.NodeId)} | {hosting} | {DecisionText.Status(resource.Decision, resource.MappingId is not null)} | {replicas} | {ingress} |");
            }

            md.Line();
        }

        var hosted = new HashSet<string>(delivery.Resources.Select(r => r.NodeId), StringComparer.Ordinal);
        DeploymentTargetEntry? entry = delivery.Target is { } chosen ? QualifiedHosting.Target(chosen) : null;
        // Without a target, the kinds that can run locally are the ones that need a host.
        DeploymentTargetEntry kinds = entry ?? CatalogSet.Embedded.Providers.FindTarget("local")!;
        bool Offered(Node node) => node is not ExternalNode && HostingSemantics.Of(node) is { } semantics && kinds.Mappings.Any(m => m.Semantics == semantics);
        string[] unmapped = [.. document.Nodes.Where(n => Offered(n) && !hosted.Contains(n.Id)).Select(n => NodeName(n.Id))];
        if (unmapped.Length > 0)
        {
            md.Heading(2, "Components without hosting")
                .Paragraph($"The design does not say where these run: {string.Join(", ", unmapped)}. Treat it as not decided, and ask.");
        }

        if (entry is { IsSourced: true })
        {
            WriteServices(md, entry);
            string[] unmatched = [.. document.Nodes
                .Where(n => HostingSemantics.Of(n) is not null && !Offered(n) && !delivery.Resources.Any(r => r.NodeId == n.Id && r.MappingId is not null))
                .Select(n => NodeName(n.Id))];
            if (unmatched.Length > 0)
            {
                md.Heading(2, $"Components without a matching {entry.Label} service")
                    .Paragraph($"No {entry.Label} service was matched to these: {string.Join(", ", unmatched)}. Ask whether they need hosting at all.");
            }
        }

        IReadOnlyList<TechnologyMisfit> misfits = HostingFit.Misfits(document, CatalogSet.Embedded, n => PlainNodeName(IndexOf(document.Nodes, d => d.Id == n.Id)));
        if (misfits.Count > 0)
        {
            md.Heading(2, "Choices that do not match the target").Paragraph("Ask which choice is right before planning around them.");
            foreach (TechnologyMisfit misfit in misfits)
            {
                md.Bullet(M.Text(misfit.Message));
            }

            md.Line();
        }

        return md.ToString();
    }

    // What each service in the design is and where that was checked. A service that hosts several kinds
    // of component can have a different note for each, so it is listed once per note.
    private void WriteServices(M md, DeploymentTargetEntry target)
    {
        ProviderMapping[] services = [.. DeliveryDesign.Resources
            .Where(r => r.MappingId is not null)
            .Select(r => (document.Nodes.FirstOrDefault(n => n.Id == r.NodeId) is { } node && HostingSemantics.Of(node) is { } semantics ? target.Find(semantics, r.MappingId!) : null)
                ?? target.Mappings.FirstOrDefault(m => m.MappingId == r.MappingId))
            .OfType<ProviderMapping>()
            .DistinctBy(m => (m.MappingId, m.Note))];
        if (services.Length == 0)
        {
            return;
        }

        md.Heading(2, $"About these {target.Label} services")
            .Paragraph("Cloud services change. Check each page again before planning around a limit or version.");
        foreach (ProviderMapping service in services)
        {
            md.Bullet($"**{service.Label}**: {service.Note} [Source]({service.Source}), checked {service.VerifiedOn}.");
        }

        md.Line();
    }

    private string WritePipeline()
    {
        Cascade.Model.Delivery delivery = DeliveryDesign;
        PipelineDesign pipeline = delivery.Pipeline;
        var md = new M().Heading(1, "Pipeline")
            .Paragraph("How code should reach each environment. It has not been run. Adapt stages, commands and paths to the repository.")
            .Heading(2, "Platform")
            .Bullet($"Platform: {(pipeline.Platform is { } platform ? $"{PlanLabels.Platform(platform)} ({DecisionText.Status(pipeline.PlatformDecision)})" : DecisionText.Status(pipeline.PlatformDecision, chosen: false))}");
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
            md.Heading(3, M.Text(stage.Name))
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
                    string label = step.Name is { } name ? $"{M.Text(name)} ({PlanLabels.Step(step.Action, step.Tool)})" : PlanLabels.Step(step.Action, step.Tool);
                    string command = step.Action == PipelineAction.Run && step.Command is { } c ? $": {M.Text(c)} (the designer's command; not verified)" : string.Empty;
                    md.Line(Invariant($"  {i + 1}. {label}{command}"));
                }
            }

            md.Line();
        }

        string[] noDeployStep = [.. pipeline.Stages
            .Where(s => s.Kind == PipelineStageKind.Deploy && QualifiedHosting.NeedsDeployCommand(delivery.Target) && !s.Steps.Any(t => t.Action == PipelineAction.Run))
            .Select(s => M.Text(s.Name))];
        if (noDeployStep.Length > 0)
        {
            md.Heading(2, "Stages without a deploy command")
                .Paragraph($"These stages do not say how to deploy: {string.Join(", ", noDeployStep)}. Ask which tool deploys to {PlanLabels.Target(delivery.Target!.Value)}, and add that step.");
        }

        // A ready-made step runs one language's tools, so it does nothing for components in another.
        string[] uncovered = [.. PipelineLanguage.Uncovered(document).Select(n => NodeName(n.Id))];
        if (uncovered.Length > 0)
        {
            string languages = Series([.. PipelineLanguage.InPipeline(document).Select(PipelineLanguage.Label)]);
            md.Heading(2, $"Components the {languages} steps do not cover")
                .Paragraph($"The {languages} steps do not build, test or check these: {string.Join(", ", uncovered)}. Ask how they are built and tested, and add those steps.");
        }

        WriteRuntimeVersions(md);
        return md.ToString();
    }

    // One setup step installs one version per language, which some components may not have recorded.
    private void WriteRuntimeVersions(M md)
    {
        string[] installed = [.. DeliveryDesign.Pipeline.Stages.SelectMany(s => s.Steps)
            .Where(t => t.Action == PipelineAction.SetupRuntime).Select(PipelineLanguage.Of).OfType<string>().Distinct(StringComparer.Ordinal)];
        foreach (string language in installed)
        {
            IReadOnlyList<(RuntimeEntry Runtime, IReadOnlyList<Node> Nodes)> recorded = PipelineLanguage.Recorded(document, language);
            if (recorded.Count < 2)
            {
                continue;
            }

            md.Heading(2, $"More than one {PipelineLanguage.Label(language)} version")
                .Paragraph($"The setup step is for {recorded[0].Runtime.Label}, the newest version recorded. Ask whether the other components move to it or need their own steps.");
            foreach ((RuntimeEntry runtime, IReadOnlyList<Node> nodes) in recorded)
            {
                md.Bullet($"{runtime.Label}: {string.Join(", ", nodes.Select(n => NodeName(n.Id)))}");
            }

            md.Line();
        }
    }

    // "A", "A and B", or "A, B and C".
    private static string Series(IReadOnlyList<string> items) =>
        items.Count == 1 ? items[0] : $"{string.Join(", ", items.SkipLast(1))} and {items[^1]}";

    private string StageName(string id) =>
        DeliveryDesign.Pipeline.Stages.FirstOrDefault(s => s.Id == id) is { } stage ? M.Text(stage.Name) : "a stage that is no longer in the design";

    private string EnvironmentName(string id) =>
        DeliveryDesign.Environments.FirstOrDefault(e => e.Id == id) is { } environment
            ? $"{M.Text(environment.Name)} (deployments: {PlanLabels.Approval(environment.Approval).ToLowerInvariant()})"
            : "an environment that is no longer in the design";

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
