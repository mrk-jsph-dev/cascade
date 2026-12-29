using Cascade.Planning.Labels;
using Cascade.Planning.Package;
using Cascade.Planning.Readiness;
using Cascade.Validation.Rules;

namespace Cascade.Planning.References;

/// <summary>
/// Decides whether the optional reference artifacts can be emitted for a design, and writes them.
/// The Bicep template and the workflow are available only for a configuration the qualified set covers
/// completely; anything else is reported with the reason instead of emitting a partial or guessed file.
/// The Terraform files may cover part of a design, and the README lists the rest.
/// </summary>
internal sealed class ReferenceArtifacts
{
    public const string InfrastructureId = "infrastructure";
    public const string PipelineId = "pipeline";
    public const string TerraformId = "terraform";
    public const string Directory = "reference";
    public const string TemplatePath = Directory + "/infra/main.bicep";
    public const string ParametersPath = Directory + "/infra/main.bicepparam";
    public const string WorkflowPath = Directory + "/github-workflows/delivery.yml";
    public const string TerraformDirectory = Directory + "/terraform";
    public const string ReadmePath = Directory + "/README.md";

    private const string InfrastructureLabel = "Infrastructure template (Bicep)";
    private const string PipelineLabel = "Pipeline workflow (GitHub Actions)";
    private const string TerraformLabel = "Infrastructure files (Terraform)";

    /// <summary>What is said about an artifact that can be included.</summary>
    public const string Available = "Reference to adapt; Cascade has not deployed or run it. Check it with the native tools listed in reference/README.md.";

    private const string AzureOnly = "The infrastructure template covers Azure only.";

    private readonly CascadeDocument _document;
    private readonly Cascade.Model.Delivery _delivery;

    public ReferenceArtifacts(CascadeDocument document)
    {
        _document = document;
        _delivery = document.Design.Delivery;
        (InfrastructureReason, InfrastructureStatus, Hosted) = AssessInfrastructure();
        (PipelineReason, PipelineStatus) = AssessPipeline();
        Terraform = TerraformAssessment.Of(document);
    }

    public IReadOnlyList<HostedComponent> Hosted { get; }

    public ArtifactStatus InfrastructureStatus { get; }

    public string InfrastructureReason { get; }

    public ArtifactStatus PipelineStatus { get; }

    public string PipelineReason { get; }

    public TerraformAssessment Terraform { get; }

    public static bool IsAvailable(ArtifactStatus status) => status == ArtifactStatus.NeedsExternalValidation;

    /// <summary>
    /// The readiness row of each artifact under <paramref name="options"/>. A reason names a plan
    /// document only when <paramref name="exportable"/>, because a blocked design has no plan documents.
    /// A plan of one design (<paramref name="area"/>) offers only the files that belong to it.
    /// </summary>
    public IReadOnlyList<ReferenceArtifact> Rows(PlanOptions options, DesignArea? area = null, bool exportable = true) =>
        [.. AllRows(options, area, exportable).Where(r => BelongsTo(r.Id, area))];

    private static bool BelongsTo(string id, DesignArea? area) => area switch
    {
        null => true,
        DesignArea.Cloud => id is InfrastructureId or TerraformId,
        DesignArea.Pipeline => id == PipelineId,
        _ => false,
    };

    private ReferenceArtifact[] AllRows(PlanOptions options, DesignArea? area, bool exportable) =>
    [
        new()
        {
            Id = InfrastructureId,
            Label = InfrastructureLabel,
            Status = InfrastructureStatus,
            Reason = !InfrastructureReason.StartsWith(AzureOnly, StringComparison.Ordinal) ? InfrastructureReason
                : !exportable ? AzureOnly
                : area == DesignArea.Cloud ? InfrastructureReason.Replace(PlanDocuments.Deployment, PlanDocuments.CloudDocument, StringComparison.Ordinal)
                : InfrastructureReason,
            Included = options.IncludeInfrastructure && IsAvailable(InfrastructureStatus),
        },
        new()
        {
            Id = PipelineId,
            Label = PipelineLabel,
            Status = PipelineStatus,
            Reason = PipelineReason,
            Included = options.IncludePipeline && IsAvailable(PipelineStatus),
        },
        new()
        {
            Id = TerraformId,
            Label = TerraformLabel,
            Status = Terraform.Status,
            Reason = Terraform.Reason,
            Included = options.IncludeTerraform && IsAvailable(Terraform.Status),
        },
    ];

    /// <summary>The reference files the package carries under <paramref name="options"/>, in reading order.</summary>
    public IReadOnlyList<PlanFile> Files(PlanOptions options)
    {
        DesignArea? area = PlanScope.Resolve(_document, options.Design);
        bool infrastructure = options.IncludeInfrastructure && BelongsTo(InfrastructureId, area) && IsAvailable(InfrastructureStatus);
        bool pipeline = options.IncludePipeline && BelongsTo(PipelineId, area) && IsAvailable(PipelineStatus);
        TerraformFiles? terraform = options.IncludeTerraform && BelongsTo(TerraformId, area) && IsAvailable(Terraform.Status)
            ? TerraformWriter.For(_delivery.Target!.Value, _document, Terraform.Components, Terraform.LeftOut).Write()
            : null;
        if (!infrastructure && !pipeline && terraform is null)
        {
            return [];
        }

        BicepTemplate? template = IsAvailable(InfrastructureStatus) ? new BicepWriter(_document, Hosted).Write() : null;
        var files = new List<PlanFile>();
        IReadOnlyList<TemplateParameter> parameters = template?.Parameters ?? [];
        bool deploysInfrastructure = _delivery.Pipeline.Stages.Any(s => s.Steps.Any(t => t.Action == PipelineAction.DeployInfrastructure));
        var workflow = new WorkflowWriter(_document, deploysInfrastructure ? parameters : []);
        files.Add(new PlanFile { Path = ReadmePath, Content = ReferenceReadme.Write(_document, infrastructure ? parameters : [], pipeline, pipeline && deploysInfrastructure ? parameters : null, terraform, workflow) });
        if (infrastructure && template is not null)
        {
            files.Add(new PlanFile { Path = TemplatePath, Content = template.Main });
            files.Add(new PlanFile { Path = ParametersPath, Content = template.ParametersFile });
        }

        if (pipeline)
        {
            files.Add(new PlanFile { Path = WorkflowPath, Content = workflow.Write() });
        }

        return [.. files, .. terraform?.Files ?? []];
    }

    private (string Reason, ArtifactStatus Status, IReadOnlyList<HostedComponent> Hosted) AssessInfrastructure()
    {
        static (string, ArtifactStatus, IReadOnlyList<HostedComponent>) Needs(string reason) => (reason, ArtifactStatus.NeedsConfiguration, []);

        if (_delivery.Target is not DeliveryTarget target)
        {
            return Needs(_delivery.Services.Count == 0 && _delivery.Environments.Count == 0 && _delivery.TargetDecision.Status == DecisionStatus.Unresolved
                ? "There are no cloud services on the canvas yet."
                : "Choose Azure as the main cloud in the project's details.");
        }

        if (target != DeliveryTarget.Azure)
        {
            return ($"{AzureOnly} {PlanDocuments.Deployment} describes your {PlanLabels.Target(target)} design.", ArtifactStatus.Unsupported, []);
        }

        if (_delivery.TargetDecision.Status != DecisionStatus.Confirmed)
        {
            return Needs("Confirm the main cloud in the project's details.");
        }

        var hosted = new List<HostedComponent>();
        var unconfirmed = new List<string>();
        var misfits = new List<string>();
        var uncovered = new List<string>();
        var noIngress = new List<string>();
        var shared = new List<string>();
        foreach (HostingResource resource in HostingResource.Of(_delivery))
        {
            Node? node = _document.Nodes.FirstOrDefault(n => n.Id == resource.NodeId);
            if (node is null || resource.Decision.Status == DecisionStatus.Delegated)
            {
                continue;
            }

            if (resource.Service.CustomService is { } custom)
            {
                uncovered.Add($"{custom} ({node.Name})");
                continue;
            }

            if (resource.Decision.Status != DecisionStatus.Confirmed || resource.MappingId is null)
            {
                unconfirmed.Add(node.Name);
                continue;
            }

            if (QualifiedHosting.MappingFor(target, resource.MappingId, node) is not { } mapping)
            {
                if (CloudDesign.Entry(resource.MappingId) is { Runs: { } runs } entry && QualifiedHosting.Target(target)!.Services!.Contains(entry)
                    && Cascade.Catalog.Resolution.HostingSemantics.Of(node) is { } semantics && runs.Contains(semantics))
                {
                    uncovered.Add($"{entry.Label} ({node.Name})");
                    continue;
                }

                misfits.Add(node.Name);
                continue;
            }

            if (QualifiedHosting.Kind(resource.MappingId) is not { } kind)
            {
                uncovered.Add($"{mapping.Label} ({node.Name})");
                continue;
            }

            if (kind == HostingKind.ContainerApp && resource.Ingress is null)
            {
                noIngress.Add(node.Name);
            }

            if (resource.Service.NodeIds.Count > 1)
            {
                shared.Add(node.Name);
            }

            hosted.Add(new HostedComponent(node, resource, kind));
        }

        if (uncovered.Count > 0)
        {
            return ($"The Bicep reference covers {QualifiedHosting.CoveredServices}, not {Names(uncovered)}.", ArtifactStatus.Unsupported, []);
        }

        if (shared.Count > 0)
        {
            return ($"The Bicep reference describes one component per service, but {Names(shared)} share one.", ArtifactStatus.Unsupported, []);
        }

        if (misfits.Count > 0)
        {
            return Needs($"Choose hosting that fits {Names(misfits)}.");
        }

        if (unconfirmed.Count > 0)
        {
            return Needs($"Confirm hosting for {Names(unconfirmed)}.");
        }

        if (noIngress.Count > 0)
        {
            return Needs($"Choose ingress for {Names(noIngress)}.");
        }

        return hosted.Count == 0
            ? _document.Nodes.Count == 0
                ? ("The Bicep reference covers services that run a part of a system. This design names no such parts.", ArtifactStatus.Unsupported, [])
                : Needs("Choose hosting for at least one component.")
            : (Available, ArtifactStatus.NeedsExternalValidation, hosted);
    }

    private (string Reason, ArtifactStatus Status) AssessPipeline()
    {
        static (string, ArtifactStatus) Needs(string reason) => (reason, ArtifactStatus.NeedsConfiguration);

        PipelineDesign pipeline = _delivery.Pipeline;
        if (pipeline.Platform is not PipelinePlatform.GitHubActions)
        {
            return Needs(pipeline.Stages.Count == 0 && pipeline.PlatformDecision.Status == DecisionStatus.Unresolved
                ? "There are no pipeline stages on the canvas yet."
                : pipeline.CustomPlatform is not null
                    ? $"The workflow file covers GitHub Actions only. {PlanDocuments.Pipeline} describes your pipeline."
                    : "Choose GitHub Actions as the pipeline platform in the project's details.");
        }

        if (pipeline.PlatformDecision.Status != DecisionStatus.Confirmed)
        {
            return Needs("Confirm the pipeline platform in the project's details.");
        }

        if (pipeline.Stages.Count == 0)
        {
            return Needs("Add at least one pipeline stage.");
        }

        string[] empty = [.. pipeline.Stages.Where(s => s.Steps.Count == 0).Select(s => s.Name)];
        if (empty.Length > 0)
        {
            return Needs($"Add steps to {Names(empty)}.");
        }

        string[] noEnvironment = [.. pipeline.Stages.Where(s => s.Kind == PipelineStageKind.Deploy && s.EnvironmentId is null).Select(s => s.Name)];
        if (noEnvironment.Length > 0)
        {
            return Needs($"Choose an environment for {Names(noEnvironment)}.");
        }

        string[] noTool = [.. pipeline.Stages.Where(s => s.Steps.Any(t => PipelineLanguage.NeedsTool(t.Action) && t.Tool is null)).Select(s => s.Name)];
        if (noTool.Length > 0)
        {
            return Needs($"Choose a build tool for every step in {Names(noTool)}.");
        }

        foreach (string language in PipelineLanguage.InPipeline(_document).Where(l => PipelineLanguage.NothingUses(_document, l)))
        {
            string[] stages = [.. pipeline.Stages.Where(s => s.Steps.Any(t => PipelineLanguage.Of(t) == language)).Select(s => s.Name)];
            string label = PipelineLanguage.Label(language);
            return Needs($"Replace the {label} steps in {Names(stages)}; no component uses {label}.");
        }

        foreach ((string login, DeliveryTarget cloud) in new[] { (PipelineAction.AzureLogin, DeliveryTarget.Azure), (PipelineAction.AwsLogin, DeliveryTarget.Aws), (PipelineAction.GcpLogin, DeliveryTarget.Gcp) })
        {
            bool signsIn = pipeline.Stages.Any(s => s.Steps.Any(t => t.Action == login));
            if (signsIn && (_delivery.Target != cloud || _delivery.TargetDecision.Status != DecisionStatus.Confirmed))
            {
                return Needs($"Confirm {PlanLabels.Target(cloud)} as the deployment target; {PlanLabels.StepAction(login)} uses it.");
            }
        }

        foreach (PipelineStage stage in pipeline.Stages)
        {
            int deploy = IndexOf(stage, PipelineAction.DeployInfrastructure);
            if (deploy < 0)
            {
                continue;
            }

            if (_delivery.Target is { } target && target != DeliveryTarget.Azure)
            {
                return Needs($"Remove {PlanLabels.StepAction(PipelineAction.DeployInfrastructure)} from {stage.Name}; the template covers Azure only.");
            }

            if (!IsAvailable(InfrastructureStatus))
            {
                return Needs($"{PlanLabels.StepAction(PipelineAction.DeployInfrastructure)} needs the infrastructure template, which is not available yet.");
            }

            int login = IndexOf(stage, PipelineAction.AzureLogin);
            if (login < 0 || login > deploy)
            {
                return Needs($"In {stage.Name}, add {PlanLabels.StepAction(PipelineAction.AzureLogin)} before {PlanLabels.StepAction(PipelineAction.DeployInfrastructure)}.");
            }
        }

        if (ContainerProblem(pipeline) is { } problem)
        {
            return Needs(problem);
        }

        // Such a job would succeed without deploying anything.
        string[] noDeployment = [.. pipeline.Stages.Where(s => s.Kind == PipelineStageKind.Deploy && !PipelineFlow.Deploys(s)).Select(s => s.Name)];
        return noDeployment.Length > 0
            ? Needs($"Add a step that deploys to {Names(noDeployment)}.")
            : (Available, ArtifactStatus.NeedsExternalValidation);
    }

    // A job starts on a clean machine and an image lives where it was built, so the steps that use one
    // have to follow its build in the same stage. A registry or service is reached after signing in.
    private string? ContainerProblem(PipelineDesign pipeline)
    {
        foreach (PipelineStage stage in pipeline.Stages)
        {
            for (int i = 0; i < stage.Steps.Count; i++)
            {
                PipelineStep step = stage.Steps[i];
                string label = PlanLabels.StepAction(step.Action);
                PipelineStep[] before = [.. stage.Steps.Take(i)];
                if (step.Action is PipelineAction.ImageScan or PipelineAction.BillOfMaterials or PipelineAction.ImagePush
                    && !before.Any(b => b.Action == PipelineAction.ImageBuild && b.NodeId == step.NodeId))
                {
                    return $"In {stage.Name}, add {PlanLabels.StepAction(PipelineAction.ImageBuild)} for the same component before {label}.";
                }

                if (step.Action == PipelineAction.ImagePush || (step.Action == PipelineAction.DeployApp && ContainerSteps.HostOf(_document, step).Host is not null))
                {
                    if (_delivery.Target is not (DeliveryTarget.Azure or DeliveryTarget.Aws or DeliveryTarget.Gcp) || _delivery.TargetDecision.Status != DecisionStatus.Confirmed)
                    {
                        return $"Confirm the main cloud in the project's details; {label} uses it.";
                    }

                    string login = ContainerSteps.Login(_delivery.Target.Value);
                    if (!before.Any(b => b.Action == login))
                    {
                        return $"In {stage.Name}, add {PlanLabels.StepAction(login)} before {label}.";
                    }
                }
            }
        }

        return null;
    }

    private static int IndexOf(PipelineStage stage, string action)
    {
        for (int i = 0; i < stage.Steps.Count; i++)
        {
            if (stage.Steps[i].Action == action)
            {
                return i;
            }
        }

        return -1;
    }

    /// <summary>"A", "A and B", "A, B and C", or the first three and how many more.</summary>
    internal static string Names(IReadOnlyList<string> names) => names.Count switch
    {
        1 => names[0],
        2 => $"{names[0]} and {names[1]}",
        3 => $"{names[0]}, {names[1]} and {names[2]}",
        _ => System.FormattableString.Invariant($"{names[0]}, {names[1]}, {names[2]} and {names.Count - 3} more"),
    };
}
