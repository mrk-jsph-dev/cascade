using Cascade.Catalog;
using Cascade.Catalog.Data;
using Cascade.Catalog.Resolution;
using Cascade.Planning.Labels;
using Cascade.Planning.Readiness;
using Cascade.Planning.References;
using Cascade.Validation.Rules;
using static System.FormattableString;
using M = Cascade.Planning.Package.MarkdownText;

namespace Cascade.Planning.Package;

/// <summary>The deployment and pipeline documents, written only when the design records delivery intent.</summary>
internal sealed partial class PlanDocuments
{
    private Cascade.Model.Delivery DeliveryDesign => _design.Delivery;

    private bool HasDeployment() =>
        _cloud || DeliveryDesign.TargetDecision.Status != DecisionStatus.Unresolved || DeliveryDesign.Environments.Count > 0 || DeliveryDesign.Services.Count > 0;

    private bool HasPipeline() =>
        _pipelinePages || DeliveryDesign.Pipeline.PlatformDecision.Status != DecisionStatus.Unresolved || DeliveryDesign.Pipeline.Stages.Count > 0;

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
            WriteEnvironmentTable(md);
        }

        IReadOnlyList<HostingResource> resources = HostingResource.Of(delivery);
        if (resources.Count == 0)
        {
            // Without components there is nothing to host; the cloud services are listed below.
            if (!_cloud || document.Nodes.Count > 0)
            {
                md.Heading(2, "Hosting").Paragraph("No hosting recorded.");
            }
        }
        else
        {
            md.Heading(2, "Hosting").Line("| Component | Hosting | Status | Copies | Reachable from |").Line("|---|---|---|---|---|");
            foreach (HostingResource resource in resources)
            {
                string hosting = ServiceCell(resource.Service);
                string replicas = resource.Scaling is { } scaling ? Invariant($"{scaling.MinReplicas} to {scaling.MaxReplicas}") : "Not set";
                string ingress = resource.Ingress is { } exposure ? PlanLabels.Ingress(exposure) : "Not set";
                md.Line($"| {NodeName(resource.NodeId)} | {hosting} | {DecisionText.Status(resource.Decision, resource.Service is not { MappingId: null, CustomService: null })} | {replicas} | {ingress} |");
            }

            md.Line();
        }

        var hosted = new HashSet<string>(resources.Select(r => r.NodeId), StringComparer.Ordinal);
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

        if (_cloud)
        {
            WriteCloud(md);
        }

        if (entry is not null && (_cloud || entry.IsSourced))
        {
            WriteServices(md, entry);
        }

        if (entry is { IsSourced: true })
        {
            string[] unmatched = [.. document.Nodes
                .Where(n => HostingSemantics.Of(n) is not null && !Offered(n) && !resources.Any(r => r.NodeId == n.Id && r.Service is not { MappingId: null, CustomService: null }))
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

    private void WriteEnvironmentTable(M md)
    {
        md.Line("| Environment | Purpose | Deployments |").Line("|---|---|---|");
        foreach (DeliveryEnvironment environment in DeliveryDesign.Environments)
        {
            md.Line($"| {M.Text(environment.Name)} | {PlanLabels.Environment(environment.Kind)} | {PlanLabels.Approval(environment.Approval)} |");
        }

        md.Line();
    }

    // The service of the target's catalog, or what the designer typed.
    private string ServiceCell(CloudService service)
    {
        if (service.CustomService is { } custom)
        {
            return $"{M.Text(custom)} (the designer's choice, not checked against the catalog)";
        }

        if (service.MappingId is not { } id)
        {
            return "Not chosen";
        }

        DeploymentTargetEntry? target = _whole.Design.Delivery.Target is { } t ? QualifiedHosting.Target(t) : null;
        return target?.Mappings.FirstOrDefault(m => m.MappingId == id)?.Label ?? target?.Services?.FirstOrDefault(s => s.Id == id)?.Label ?? M.Id(id);
    }

    // The cloud design as a whole. Names, notes, sizes and purposes are the designer's words.
    private void WriteCloud(M md)
    {
        WriteCloudServices(md);
        WriteCloudConnections(md);
        WriteEnvironmentDifferences(md);
    }

    private void WriteCloudServices(M md)
    {
        Cascade.Model.Delivery delivery = DeliveryDesign;
        // On its own, a cloud design has these columns only when it uses them.
        bool showRuns = !_standalone || delivery.Services.Any(s => s.NodeIds.Count > 0);
        bool showBoundary = !_standalone || delivery.Services.Any(s => s.GroupId is not null);
        md.Heading(2, "Cloud services");
        if (delivery.Services.Count == 0)
        {
            md.Paragraph("No cloud services recorded.");
        }
        else
        {
            md.Line($"| Ref | Name | Service | Status |{(showRuns ? " Runs |" : string.Empty)}{(showBoundary ? " Group |" : string.Empty)}")
                .Line($"|---|---|---|---|{(showRuns ? "---|" : string.Empty)}{(showBoundary ? "---|" : string.Empty)}");
            for (int i = 0; i < delivery.Services.Count; i++)
            {
                CloudService service = delivery.Services[i];
                string runs = service.NodeIds.Count == 0 ? "No component" : string.Join(", ", service.NodeIds.Select(NodeName));
                string boundary = document.Groups.FirstOrDefault(g => g.Id == service.GroupId) is { } group ? M.Text(group.Name) : "None";
                md.Line(Invariant($"| S{i + 1} | {M.Text(CloudDesign.Name(document, service))} | {ServiceCell(service)} | {DecisionText.Status(service.Decision, service is not { MappingId: null, CustomService: null })} |{(showRuns ? $" {runs} |" : string.Empty)}{(showBoundary ? $" {boundary} |" : string.Empty)}"));
            }

            md.Line();
        }

        CloudService[] explained = [.. delivery.Services.Where(s => s.Notes is not null || DecisionText.Rationale(s.Decision) is not null)];
        if (explained.Length > 0)
        {
            md.Heading(3, "Notes").Paragraph(DataRule);
            foreach (CloudService service in explained)
            {
                string[] texts = [.. new[] { service.Notes is { } notes ? M.Text(notes) : null, DecisionText.Rationale(service.Decision) }.OfType<string>()];
                md.Bullet($"{ServiceName(service.Id)}: {string.Join(" ", texts)}");
            }

            md.Line();
        }
    }

    private void WriteCloudConnections(M md)
    {
        Cascade.Model.Delivery delivery = DeliveryDesign;
        if (delivery.Connections.Count > 0)
        {
            md.Heading(2, "Cloud connections")
                .Paragraph("Which services work together. How each connection is secured still needs to be settled.")
                .Line("| From | To | Purpose |").Line("|---|---|---|");
            foreach (CloudConnection connection in delivery.Connections)
            {
                md.Line($"| {ServiceName(connection.From)} | {ServiceName(connection.To)} | {(connection.Label is { } label ? M.Text(label) : "Not recorded")} |");
            }

            md.Line();
        }
    }

    private void WriteEnvironmentDifferences(M md)
    {
        Cascade.Model.Delivery delivery = DeliveryDesign;
        if (delivery.Services.Any(s => s.Environments.Count > 0))
        {
            md.Heading(2, "Differences per environment")
                .Paragraph("A service is used the same way in every environment that is not listed for it. Sizes are the designer's words and were not checked.")
                .Line("| Service | Environment | Used | Size | Copies |").Line("|---|---|---|---|---|");
            foreach (CloudService service in delivery.Services)
            {
                foreach (ServiceEnvironment own in service.Environments)
                {
                    string environment = delivery.Environments.FirstOrDefault(e => e.Id == own.EnvironmentId) is { } e ? M.Text(e.Name) : "an environment that is no longer in the design";
                    string copies = own.Scaling is { } scaling ? Invariant($"{scaling.MinReplicas} to {scaling.MaxReplicas}") : "Not set";
                    md.Line($"| {ServiceName(service.Id)} | {environment} | {(own.Used ? "Yes" : "No")} | {(own.Size is { } size ? M.Text(size) : "Not set")} | {copies} |");
                }
            }

            md.Line();
        }
    }

    private string ServiceName(string id)
    {
        int index = IndexOf(DeliveryDesign.Services, s => s.Id == id);
        return index < 0 ? "a service that is no longer in the design" : Invariant($"{M.Text(CloudDesign.Name(document, DeliveryDesign.Services[index]))} (S{index + 1})");
    }

    // What each service in the design is and where that was checked. A service that hosts several kinds
    // of component can have a different note for each, so it is listed once per note.
    private void WriteServices(M md, DeploymentTargetEntry target)
    {
        (string Id, string Label, string? Note, string? Source, string? VerifiedOn)[] services = [.. HostingResource.Of(DeliveryDesign)
            .Where(r => r.MappingId is not null)
            .Select(r => (document.Nodes.FirstOrDefault(n => n.Id == r.NodeId) is { } node && HostingSemantics.Of(node) is { } semantics ? target.Find(semantics, r.MappingId!) : null)
                ?? target.Mappings.FirstOrDefault(m => m.MappingId == r.MappingId))
            .OfType<ProviderMapping>()
            .Where(m => m.Source is not null)
            .Select(m => (m.MappingId, m.Label, m.Note, m.Source, m.VerifiedOn))
            .DistinctBy(m => (m.MappingId, m.Note))];
        if (_cloud)
        {
            services = [.. services, .. DeliveryDesign.Services
                .Select(s => target.Services!.FirstOrDefault(e => e.Id == s.MappingId))
                .OfType<CloudServiceEntry>()
                .Where(e => !services.Any(s => s.Id == e.Id))
                .DistinctBy(e => e.Id)
                .Select(e => (e.Id, e.Label, (string?)e.Note, (string?)e.Source, (string?)e.VerifiedOn))];
        }

        if (services.Length == 0)
        {
            return;
        }

        md.Heading(2, $"About these {target.Label} services")
            .Paragraph("Cloud services change. Check each page again before planning around a limit or version.");
        foreach ((string _, string label, string? note, string? source, string? verifiedOn) in services)
        {
            md.Bullet($"**{label}**: {note} [Source]({source}), checked {verifiedOn}.");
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
            .Bullet($"Platform: {PlatformText(pipeline)}");
        if (DecisionText.Rationale(pipeline.PlatformDecision) is { } rationale)
        {
            md.Bullet(rationale);
        }

        if (_pipelinePages)
        {
            WriteTriggers(md);
        }
        else
        {
            md.Line();
        }

        md.Heading(2, "Stages");
        if (_pipelinePages && pipeline.Stages.Count > 0)
        {
            md.Paragraph(DataRule);
        }

        if (pipeline.Stages.Count == 0)
        {
            md.Paragraph("No stages recorded.");
            if (_standalone && !_cloud)
            {
                WriteSystemNotes(md);
            }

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

            if (stage.RunsOn is { } triggers)
            {
                md.Bullet($"Runs for: {string.Join(", ", triggers.Select(PlanLabels.Trigger))}");
            }

            if (stage.RunWhen is { } condition)
            {
                md.Bullet(condition == StageCondition.Failure ? "Runs only when a stage it waits for failed" : "Runs whether or not the stages before it succeeded");
            }

            if (document.Groups.FirstOrDefault(g => g.Id == stage.GroupId) is { } group)
            {
                md.Bullet($"Group: {M.Text(group.Name)}");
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
                    string component = step.NodeId is { } nodeId ? $", for {NodeName(nodeId)}" : string.Empty;
                    md.Line(Invariant($"  {i + 1}. {label}{component}{command}{(step.Notes is { } notes ? $". Note: {M.Text(notes)}" : string.Empty)}"));
                }
            }

            md.Line();
        }

        string[] noDeployStep = [.. pipeline.Stages
            .Where(s => s.Kind == PipelineStageKind.Deploy && (_standalone ? !PipelineFlow.Deploys(s) : QualifiedHosting.NeedsDeployCommand(delivery.Target) && !s.Steps.Any(t => t.Action is PipelineAction.Run or PipelineAction.DeployApp or PipelineAction.Other or "terraform-apply" or "canary-release" or "blue-green" or "roll-back")))
            .Select(s => M.Text(s.Name))];
        if (noDeployStep.Length > 0)
        {
            md.Heading(2, "Stages without a deploy command")
                .Paragraph($"These stages do not say how to deploy: {string.Join(", ", noDeployStep)}. Ask which tool deploys{(_whole.Design.Delivery.Target is { } cloud ? $" to {PlanLabels.Target(cloud)}" : " there")}, and add that step.");
        }

        if (_pipelinePages)
        {
            WritePractices(md);
        }

        // A ready-made step runs one language's tools, so it does nothing for components in another.
        string[] uncovered = [.. PipelineLanguage.Uncovered(_whole).Select(n => NodeName(n.Id))];
        if (uncovered.Length > 0)
        {
            string languages = Series([.. PipelineLanguage.InPipeline(_whole).Select(PipelineLanguage.Label)]);
            md.Heading(2, $"Components the {languages} steps do not cover")
                .Paragraph($"The {languages} steps do not build, test or check these: {string.Join(", ", uncovered)}. Ask how they are built and tested, and add those steps.");
        }

        WriteRuntimeVersions(md);
        if (_standalone)
        {
            WritePipelineDependencies(md);
            if (!_cloud)
            {
                WriteSystemNotes(md);
            }
        }

        return md.ToString();
    }

    // What starts the pipeline. Branches and tags are the designer's words, or patterns with an asterisk.
    private void WriteTriggers(M md)
    {
        md.Line().Heading(2, "What starts it");
        if (DeliveryDesign.Pipeline.Triggers is not { Count: > 0 } triggers)
        {
            md.Paragraph("Nothing recorded, so a person starts it. Ask whether changes should start it too.");
            return;
        }

        foreach (PipelineTrigger trigger in triggers)
        {
            string limit = (trigger.Branches ?? trigger.Tags) is { Count: > 0 } patterns
                ? $": {string.Join(", ", patterns.Select(M.Text))}"
                : trigger.Schedule is { } schedule ? $": {M.Text(schedule)} (cron, UTC)" : string.Empty;
            md.Bullet(PlanLabels.Trigger(trigger.Kind) + limit);
        }

        if (DeliveryDesign.Environments.Any(e => e.Approval == ApprovalPolicy.Manual) && DeliveryDesign.Pipeline.Platform == PipelinePlatform.GitHubActions)
        {
            md.Bullet("Approvals: GitHub applies them through the environment's required reviewers. For a private repository that needs GitHub Enterprise; on the Free, Pro and Team plans it works in public repositories only. Check this before relying on it.");
        }

        md.Line();
    }

    // What each practice in use is for, with the page it was checked against.
    private void WritePractices(M md)
    {
        var used = DeliveryDesign.Pipeline.Stages.SelectMany(s => s.Steps).Select(t => t.Action).ToHashSet(StringComparer.Ordinal);
        PipelinePractice[] known = [.. CatalogSet.Embedded.Pipeline.Practices.Where(p => p.Source is not null && used.Contains(p.Id))];
        if (known.Length > 0)
        {
            md.Heading(2, "About these steps").Paragraph("Tools and their terms change. Check each page again before choosing one.");
            foreach (PipelinePractice practice in known)
            {
                md.Bullet($"**{practice.Label}**: {practice.Note} [Source]({practice.Source}), checked {practice.VerifiedOn}.");
            }

            md.Line();
        }

        string[] unknown = [.. used.Where(a => CatalogSet.Embedded.Pipeline.Find(a) is null).Select(PlanLabels.StepAction).Distinct(StringComparer.Ordinal).Order(StringComparer.Ordinal)];
        if (unknown.Length > 0)
        {
            md.Heading(2, "Steps that are not known").Paragraph($"The design names these steps, but nothing is known about them: {string.Join(", ", unknown.Select(M.Id))}. Ask what they should do.");
        }
    }

    // One setup step installs one version per language, which some components may not have recorded.
    private void WriteRuntimeVersions(M md)
    {
        string[] installed = [.. DeliveryDesign.Pipeline.Stages.SelectMany(s => s.Steps)
            .Where(t => t.Action == PipelineAction.SetupRuntime).Select(PipelineLanguage.Of).OfType<string>().Distinct(StringComparer.Ordinal)];
        foreach (string language in installed)
        {
            IReadOnlyList<(RuntimeEntry Runtime, IReadOnlyList<Node> Nodes)> recorded = PipelineLanguage.Recorded(_whole, language);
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
    private static string Series(List<string> items) =>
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

        foreach (CloudService service in delivery.Services.Where(r => r.Decision.Status == DecisionStatus.Delegated))
        {
            yield return $"hosting:{service.Id}";
        }

        if (delivery.Pipeline.PlatformDecision.Status == DecisionStatus.Delegated)
        {
            yield return "delivery:pipeline";
        }
    }
}
