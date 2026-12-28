using Cascade.Planning.Labels;
using Cascade.Planning.Package;
using M = Cascade.Planning.Package.MarkdownText;

namespace Cascade.Planning.References;

/// <summary>The README that explains where the reference files go, what they need and what they leave out.</summary>
internal static class ReferenceReadme
{
    /// <summary>Validator versions that references generated from representative designs are checked with; the delivery-references workflow pins the same versions.</summary>
    public const string Validators = "Bicep CLI 0.49.2 and actionlint 1.7.12";

    private const string BicepValidator = "Bicep CLI 0.49.2";

    /// <summary>The validator for a design whose cloud has no infrastructure template.</summary>
    private const string WorkflowValidator = "actionlint 1.7.12";

    /// <param name="document">The design.</param>
    /// <param name="templateParameters">Parameters of the included template; empty when it is not included.</param>
    /// <param name="pipeline">Whether the workflow is included.</param>
    /// <param name="workflowParameters">Template parameters the workflow's deploy step passes, or null when it has no deploy step.</param>
    /// <param name="terraform">The included Terraform files, or null.</param>
    /// <param name="exporter">Writes the workflow, and knows which steps it cannot write.</param>
    public static string Write(CascadeDocument document, IReadOnlyList<TemplateParameter> templateParameters, bool pipeline, IReadOnlyList<TemplateParameter>? workflowParameters, TerraformFiles? terraform, IPipelineExporter exporter)
    {
        bool infrastructure = templateParameters.Count > 0;
        bool signsIn = pipeline && document.Design.Delivery.Pipeline.Stages.Any(s => s.Steps.Any(t => t.Action == PipelineAction.AzureLogin));
        bool signsInToAws = pipeline && document.Design.Delivery.Pipeline.Stages.Any(s => s.Steps.Any(t => t.Action == PipelineAction.AwsLogin));
        bool signsInToGcp = pipeline && document.Design.Delivery.Pipeline.Stages.Any(s => s.Steps.Any(t => t.Action == PipelineAction.GcpLogin));
        bool ownDeployCommand = QualifiedHosting.NeedsDeployCommand(document.Design.Delivery.Target);
        var md = new M().Heading(1, "Example deployment files")
            .Paragraph($"Example deployment files for {M.Quoted(document.Name)}, to adapt to the repository and its environments. They have not been deployed or run, and contain no credentials.")
            .Heading(2, "Files");
        if (infrastructure)
        {
            md.Bullet($"{M.Id("infra/main.bicep")}: Azure resources for the components with confirmed hosting. Copy it to {M.Id("infra/main.bicep")} in the repository.")
                .Bullet($"{M.Id("infra/main.bicepparam")}: reads every parameter from an environment variable (table below). Copy it next to the template.");
        }

        if (pipeline)
        {
            md.Bullet($"{M.Id("github-workflows/delivery.yml")}: one job per pipeline stage. Copy it to {M.Id(".github/workflows/delivery.yml")}.");
        }

        if (terraform is not null)
        {
            md.Bullet($"{M.Id("terraform/")}: Terraform files for the components with confirmed hosting that they cover. Copy the folder to {M.Id("terraform/")} in the repository.");
        }

        string validators = terraform is null ? ownDeployCommand ? WorkflowValidator : Validators
            : infrastructure ? $"{(pipeline ? Validators : BicepValidator)}, and {QualifiedTerraform.Validators}"
            : pipeline ? $"{WorkflowValidator}, and {QualifiedTerraform.Validators}" : QualifiedTerraform.Validators;
        md.Line().Heading(2, "Check before use")
            .Paragraph($"These files have not been checked. Run these first, for example with {validators}:");
        if (infrastructure)
        {
            md.Bullet($"{M.Id("bicep build infra/main.bicep")} and {M.Id("bicep lint infra/main.bicep")}")
                .Bullet($"{M.Id("bicep build-params infra/main.bicepparam")}, with the environment variables below set");
        }

        if (pipeline)
        {
            md.Bullet(M.Id("actionlint .github/workflows/delivery.yml"));
        }

        if (terraform is not null)
        {
            md.Bullet($"In the {M.Id("terraform/")} folder: {M.Id("terraform init -backend=false")}, then {M.Id("terraform validate")}. Neither needs a cloud sign-in.");
        }

        md.Line();
        if (pipeline)
        {
            WriteUnfinished(md, document, exporter);
            WriteExpectations(md, document.Design.Delivery.Pipeline);
            WriteContainers(md, document, exporter);
        }

        var rows = new List<(string Variable, string Source, string Description)>();
        if (pipeline && workflowParameters is not null)
        {
            rows.Add((WorkflowWriter.ResourceGroupVariable, "Variable", "Resource group the deploy step deploys to."));
        }

        if (signsIn)
        {
            rows.Add(("AZURE_CLIENT_ID", "Variable", "Client id of the Microsoft Entra application or managed identity with a federated credential for this repository."));
            rows.Add(("AZURE_TENANT_ID", "Variable", "Microsoft Entra tenant id."));
            rows.Add(("AZURE_SUBSCRIPTION_ID", "Variable", "Azure subscription id."));
        }

        if (signsInToAws)
        {
            rows.Add((WorkflowWriter.AwsRoleVariable, "Variable", "ARN of the IAM role the workflow assumes. Its trust policy should allow only this repository, and the environment or branch that deploys."));
            rows.Add((WorkflowWriter.AwsRegionVariable, "Variable", "AWS Region to deploy to."));
        }

        if (signsInToGcp)
        {
            rows.Add((WorkflowWriter.GcpProjectVariable, "Variable", "Id of the Google Cloud project to deploy to."));
            rows.Add((WorkflowWriter.GcpProviderVariable, "Variable", $"Full name of the workload identity provider for GitHub, which starts with {M.Id("projects/")} and the project number. Its attribute condition should allow only this repository, and the environment or branch that deploys."));
        }

        if (pipeline)
        {
            AddContainerRows(rows, document, exporter);
        }

        // Without a step that deploys the template, only the parameters file reads the template's values.
        bool templateApart = pipeline && infrastructure && workflowParameters is null;
        bool workflowReads = pipeline && !(templateApart && rows.Count == 0);
        foreach (TemplateParameter parameter in infrastructure ? templateParameters : workflowParameters ?? [])
        {
            rows.Add((parameter.EnvironmentVariable, parameter.Secure ? "Secret" : "Variable", $"{M.Text(parameter.Description)} Template parameter {M.Id(parameter.Name)}."));
        }

        if (rows.Count > 0)
        {
            md.Heading(2, "Placeholders")
                .Paragraph(workflowReads
                    ? $"Names are placeholders: rename them consistently if the repository uses others. The workflow reads each from a GitHub variable or secret of the same name{(templateApart ? ", except the template parameters" : string.Empty)}; set environment-specific values on the GitHub environment."
                        + (templateApart ? $" This workflow does not deploy the template: {M.Id("infra/main.bicepparam")} reads the template parameters from environment variables of the same name. Set them before building or deploying with that file." : string.Empty)
                    : "Names are placeholders: rename them consistently if the repository uses others. Set each as an environment variable before building or deploying with the parameters file.")
                .Line("| Name | Kind | What it is |")
                .Line("|---|---|---|");
            foreach ((string variable, string source, string description) in rows)
            {
                md.Line($"| {M.Id(variable)} | {source} | {description} |");
            }

            md.Line();
        }

        if (terraform is not null)
        {
            TerraformReadme.Write(md, terraform, infrastructure, pipeline);
        }

        md.Heading(2, "Not included");
        if (terraform is not null)
        {
            md.Bullet("Networks, DNS names, certificates, container registries and images. The Terraform files take the existing ones as values.");
        }

        if (ownDeployCommand && terraform is not null)
        {
            if (pipeline)
            {
                md.Bullet($"The command that deploys to {PlanLabels.Target(document.Design.Delivery.Target!.Value)}, unless the design has one.");
            }
        }
        else if (ownDeployCommand)
        {
            md.Bullet($"Infrastructure files for {PlanLabels.Target(document.Design.Delivery.Target!.Value)}, and the command that deploys to it unless the design has one.");
        }
        else
        {
            md.Bullet("Network isolation, firewall rules and private endpoints. The services keep their default network access until you configure it.")
                .Bullet("Role assignments for the container apps' managed identities, and registry credentials for private images.");
        }

        if (infrastructure)
        {
            WriteLeftOut(md, document);
        }

        md.Bullet("Application settings, connection strings and secrets for the components.");
        if (document.Nodes.Any(PlanDocuments.IsAi))
        {
            md.Bullet("The AI components of the design (model providers and gateways, vector indexes, agents and tool servers). There is no example for them here.");
        }

        if (pipeline)
        {
            if (document.Design.Delivery.Pipeline.Triggers is not { Count: > 0 })
            {
                md.Bullet("Triggers: the workflow runs only when dispatched manually. Add the triggers the repository uses.");
            }

            md.Bullet($"Approvals: GitHub applies a manual approval through the environment's protection rules (repository settings), not through the workflow file.{(PipelineDesignUse.InUse(document) ? " Required reviewers in a private repository need GitHub Enterprise; on the Free, Pro and Team plans they work in public repositories only." : string.Empty)}");
            if (EnvironmentsWithSeveralStages(document) is { Length: > 0 } environments)
            {
                md.Bullet($"Order between runs: more than one stage uses {string.Join(", ", environments)}, and a run does not wait for the other stages of another run. A release can therefore deploy while an earlier one is still being checked or rolled back. Start a release only when the last one has finished.");
            }

            if (signsIn)
            {
                md.Bullet("The federated credential that lets the workflow sign in to Azure with OpenID Connect.");
            }

            if (signsInToAws)
            {
                md.Bullet("The IAM identity provider for GitHub, and the role and permissions the workflow needs in AWS.");
            }

            if (signsInToGcp)
            {
                md.Bullet("The workload identity pool and provider for GitHub, and the roles the workflow needs in Google Cloud.")
                    .Bullet($"Ignore rules for {M.Id("gha-creds-*.json")}. The sign-in action writes a credentials file with such a name to the workspace; keep it out of commits, container images and build output.")
                    .Bullet($"Support from Google for the sign-in action. {M.Id("google-github-actions/auth")} states that it is not an officially supported Google product.");
            }
        }

        return md.ToString();
    }

    // A workflow with triggers gives each stage its own concurrency group, and one without has none. A group that
    // several stages share is no remedy: a newer job replaces the one that waits in it, which could be the rollback.
    private static string[] EnvironmentsWithSeveralStages(CascadeDocument document) =>
        [.. document.Design.Delivery.Environments
            .Where(e => document.Design.Delivery.Pipeline.Stages.Count(s => s.EnvironmentId == e.Id) > 1)
            .Select(e => M.Text(e.Name))];

    // What the cloud design records and the template does not describe.
    private static void WriteLeftOut(M md, CascadeDocument document)
    {
        CloudService[] left = [.. document.Design.Delivery.Services.Where(s => s.NodeIds.Count == 0)];
        if (left.Length > 0)
        {
            md.Bullet($"Cloud services that run no component of the design: {string.Join(", ", left.Select(s => M.Text(CloudDesign.Name(document, s))))}. The template does not create them.");
        }

        if (document.Design.Delivery.Connections.Count > 0)
        {
            md.Bullet("The connections between cloud services.");
        }

        if (document.Design.Delivery.Services.Any(s => s.Environments.Count > 0))
        {
            md.Bullet("What differs per environment. The template is the same for each one.");
        }
    }

    // Steps that stop the run until someone writes them, so that a design's gap is never skipped quietly.
    private static void WriteUnfinished(M md, CascadeDocument document, IPipelineExporter exporter)
    {
        (PipelineStage Stage, PipelineStep Step, string Gap)[] open = [.. document.Design.Delivery.Pipeline.Stages
            .SelectMany(s => s.Steps.Select(t => (Stage: s, Step: t, Gap: exporter.Gap(t))))
            .Where(x => x.Gap is not null)
            .Select(x => (x.Stage, x.Step, x.Gap!))];
        if (open.Length == 0)
        {
            return;
        }

        md.Heading(2, "Steps to write yourself")
            .Paragraph("Each of these steps stops its job with an error until you replace it. That is deliberate: a missing check should not look like one that passed.");
        foreach ((PipelineStage stage, PipelineStep step, string gap) in open)
        {
            md.Bullet($"{M.Text(step.Name ?? PlanLabels.Step(step.Action, step.Tool))} in {M.Text(stage.Name)}: {M.Text(gap)}.");
        }

        md.Line();
    }

    private static void AddContainerRows(List<(string Variable, string Source, string Description)> rows, CascadeDocument document, IPipelineExporter exporter)
    {
        PipelineStep[] steps = [.. document.Design.Delivery.Pipeline.Stages.SelectMany(s => s.Steps).Where(t => ContainerSteps.UsesImage(t.Action) && exporter.Gap(t) is null)];
        foreach (IGrouping<string, PipelineStep> component in steps.GroupBy(t => ContainerSteps.Prefix(document, t), StringComparer.Ordinal))
        {
            string name = document.Nodes.FirstOrDefault(n => n.Id == component.First().NodeId) is { } node ? M.Text(node.Name) : "the application";
            rows.Add((component.Key + "IMAGE_REPOSITORY", "Variable", $"Container image of {name}: registry, repository and name, without a tag."));
            if (component.Any(t => t.Action == PipelineAction.ImageBuild))
            {
                rows.Add((component.Key + "DOCKERFILE", "Variable", $"Path of the Dockerfile of {name}, from the repository's root folder."));
            }

            if (component.FirstOrDefault(t => t.Action == PipelineAction.DeployApp) is not { } deploy)
            {
                continue;
            }

            AppHost? host = ContainerSteps.HostOf(document, deploy).Host;
            string service = host switch { AppHost.ContainerApp => "container app", AppHost.EcsService => "Amazon ECS service", _ => "Cloud Run service" };
            rows.Add((component.Key + "SERVICE", "Variable", $"Name of the {service} that runs {name}. It has to exist already."));
            if (host == AppHost.EcsService)
            {
                rows.Add((component.Key + "TASK_FAMILY", "Variable", $"Family of the task definition that runs {name}."));
                rows.Add((component.Key + "CONTAINER", "Variable", $"Name of the container of {name} in that task definition."));
            }
        }

        bool Deploys(AppHost host) => steps.Any(t => t.Action == PipelineAction.DeployApp && ContainerSteps.HostOf(document, t).Host == host);
        if (Deploys(AppHost.ContainerApp) && !rows.Any(r => r.Variable == WorkflowWriter.ResourceGroupVariable))
        {
            rows.Add((WorkflowWriter.ResourceGroupVariable, "Variable", "Resource group of the container apps."));
        }

        if (Deploys(AppHost.EcsService))
        {
            rows.Add((WorkflowWriter.EcsClusterVariable, "Variable", "Name of the Amazon ECS cluster of the services."));
        }

        if (Deploys(AppHost.CloudRunService))
        {
            rows.Add((WorkflowWriter.GcpServiceAccountVariable, "Variable", "Email address of the service account the workflow acts as. Cloud Run does not accept a federated identity on its own, so the identity from GitHub needs permission to act as this account."));
            rows.Add((WorkflowWriter.GcpRegionVariable, "Variable", "Region of the Cloud Run services."));
        }
    }

    private static void WriteContainers(M md, CascadeDocument document, IPipelineExporter exporter)
    {
        PipelineStep[] steps = [.. document.Design.Delivery.Pipeline.Stages.SelectMany(s => s.Steps).Where(t => exporter.Gap(t) is null)];
        bool Has(string action) => steps.Any(t => t.Action == action);
        if (!Has(PipelineAction.SecretScan) && !steps.Any(t => ContainerSteps.UsesImage(t.Action)))
        {
            return;
        }

        md.Heading(2, "What the security, image and deployment steps do");
        if (Has(PipelineAction.SecretScan))
        {
            md.Bullet("The secret scan checks the files of the commit, not the repository's history. It hides what it finds in the log.");
        }

        if (Has(PipelineAction.ImageBuild))
        {
            md.Bullet("Images are built from the repository's root folder and tagged with the commit, so a later stage can name the same image.");
        }

        if (Has(PipelineAction.ImageScan))
        {
            md.Bullet("The image scan fails when it finds a known vulnerability, and also when it finds no packages to check, as in an image with only one program file.");
        }

        if (Has(PipelineAction.BillOfMaterials))
        {
            md.Bullet("The bill of materials is an SPDX file, kept with the run for as long as the repository keeps artifacts.");
        }

        if (Has(PipelineAction.ImagePush))
        {
            md.Bullet("The registry has to exist, and the identity that signs in needs permission to push to it.");
        }

        if (Has(PipelineAction.DeployApp))
        {
            md.Bullet("A deployment changes only the image of a service that already runs. The image has to be in the registry with the commit's tag, the service needs permission to pull it, and the identity that signs in needs permission to update the service.")
                .Bullet("These deployment steps have not been run against a cloud account.");
        }

        if (document.Design.Delivery.Pipeline.Triggers?.Any(t => t.Kind == PipelineTriggerKind.ChangeProposed) == true && steps.Any(t => t.Action is PipelineAction.AzureLogin or PipelineAction.AwsLogin or PipelineAction.GcpLogin))
        {
            md.Bullet("A run for a change proposed from a fork cannot sign in to the cloud. Keep the sign-in steps in stages that do not run for proposed changes.");
        }

        md.Line();
    }

    // The shared steps run a tool's usual commands, which work only when the repository is laid out for them.
    private static void WriteExpectations(M md, PipelineDesign pipeline)
    {
        ILookup<PipelineTool, string> used = pipeline.Stages.SelectMany(s => s.Steps)
            .Where(t => t.Tool is not null && PipelineLanguage.NeedsTool(t.Action))
            .ToLookup(t => t.Tool!.Value, t => t.Action);
        if (used.Count == 0)
        {
            return;
        }

        md.Heading(2, "What the build steps expect")
            .Paragraph("The commands run in the repository's root folder. For a project in another folder, set the working directory of its steps.");
        foreach (IGrouping<PipelineTool, string> tool in used.OrderBy(g => g.Key))
        {
            md.Bullet($"{PipelineLanguage.Label(PipelineLanguage.Of(tool.Key))} with {PlanLabels.Tool(tool.Key)}: {string.Join(" ", ToolCommands.Expectations(tool.Key, tool.ToHashSet()))}");
        }

        md.Line();
    }
}
