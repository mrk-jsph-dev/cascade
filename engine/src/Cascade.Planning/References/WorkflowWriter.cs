using System.Text;
using Cascade.Catalog;
using Cascade.Packaging;
using Cascade.Planning.Labels;
using static System.FormattableString;

namespace Cascade.Planning.References;

/// <summary>
/// Writes the GitHub Actions reference workflow: one job per stage, in document order, with
/// <c>needs</c> from the stage dependencies and the stage's environment. Without triggers in the
/// design it runs only on manual dispatch, because Cascade does not know the repository's branches.
/// Actions are pinned to the commits <see cref="QualifiedHosting"/> lists, and only jobs that sign in
/// to a cloud get <c>id-token: write</c>.
/// </summary>
/// <remarks>
/// GitHub evaluates <c>${{ }}</c> wherever it appears, names included, so the designer's text is
/// written with that opening broken up. The one exception is a custom command, which the designer
/// wrote as code. Conditions compare the event's name and never a branch or tag.
/// </remarks>
internal sealed class WorkflowWriter(CascadeDocument document, IReadOnlyList<TemplateParameter> templateParameters) : IPipelineExporter
{
    /// <summary>Repository variable with the resource group the deploy step targets.</summary>
    public const string ResourceGroupVariable = "AZURE_RESOURCE_GROUP";

    /// <summary>Repository variables azure/login reads for OpenID Connect sign-in.</summary>
    public static readonly IReadOnlyList<string> LoginVariables = ["AZURE_CLIENT_ID", "AZURE_TENANT_ID", "AZURE_SUBSCRIPTION_ID"];

    /// <summary>Repository variables configure-aws-credentials reads for OpenID Connect sign-in.</summary>
    public const string AwsRoleVariable = "AWS_ROLE_TO_ASSUME";

    /// <inheritdoc cref="AwsRoleVariable"/>
    public const string AwsRegionVariable = "AWS_REGION";

    /// <summary>Repository variables google-github-actions/auth reads for direct workload identity federation.</summary>
    public const string GcpProjectVariable = "GCP_PROJECT_ID";

    /// <inheritdoc cref="GcpProjectVariable"/>
    public const string GcpProviderVariable = "GCP_WORKLOAD_IDENTITY_PROVIDER";

    /// <summary>Repository variable with the region of the Cloud Run services.</summary>
    public const string GcpRegionVariable = "GCP_REGION";

    /// <summary>Repository variable with the service account that deploys to Cloud Run.</summary>
    public const string GcpServiceAccountVariable = "GCP_SERVICE_ACCOUNT";

    /// <summary>Repository variable with the ECS cluster of the services.</summary>
    public const string EcsClusterVariable = "ECS_CLUSTER";

    /// <summary>Practices with a ready-made step.</summary>
    public static readonly IReadOnlyList<string> Written =
    [
        PipelineAction.Checkout, PipelineAction.SetupDotnet, PipelineAction.DotnetBuild, PipelineAction.DotnetTest, PipelineAction.DependencyAudit,
        PipelineAction.SetupRuntime, PipelineAction.Build, PipelineAction.Test, PipelineAction.Audit, PipelineAction.SecretScan,
        PipelineAction.ImageBuild, PipelineAction.ImageScan, PipelineAction.BillOfMaterials, PipelineAction.ImagePush,
        PipelineAction.AzureLogin, PipelineAction.AwsLogin, PipelineAction.GcpLogin, PipelineAction.DeployInfrastructure, PipelineAction.DeployApp, PipelineAction.Run,
    ];

    /// <inheritdoc/>
    public PipelinePlatform Platform => PipelinePlatform.GitHubActions;

    /// <inheritdoc/>
    public string? Gap(PipelineStep step) => step.Action switch
    {
        PipelineAction.DeployApp => ContainerSteps.HostOf(document, step).Gap,
        PipelineAction.Other => "it is described in the designer's own words",
        _ when Written.Contains(step.Action) => null,
        _ when CatalogSet.Embedded.Pipeline.Find(step.Action) is null => "Cascade does not know this practice",
        _ => "there is no ready-made step for it",
    };

    /// <inheritdoc/>
    public string Write()
    {
        Cascade.Model.Delivery delivery = document.Design.Delivery;
        IReadOnlyList<PipelineStage> stages = delivery.Pipeline.Stages;
        Dictionary<string, string> jobIds = JobIds(stages);
        var yaml = new StringBuilder()
            .Append("# Example workflow for the design \"").Append(Escape.CommentLine(document.Name)).Append("\".\n")
            .Append("# It is an example to adapt, not a tested pipeline. See reference/README.md.\n")
            .Append("name: ").Append(Text("Delivery: " + document.Name)).Append('\n');
        WriteTriggers(yaml, delivery.Pipeline.Triggers ?? []);
        yaml
            .Append("permissions:\n  contents: read\n")
            .Append("jobs:\n");
        foreach (PipelineStage stage in stages)
        {
            yaml.Append("  ").Append(jobIds[stage.Id]).Append(":\n")
                .Append("    name: ").Append(Text(stage.Name)).Append('\n');
            string[] needs = [.. stage.DependsOn.Where(jobIds.ContainsKey).Select(d => jobIds[d])];
            if (needs.Length > 0)
            {
                yaml.Append("    needs: [").Append(string.Join(", ", needs)).Append("]\n");
            }

            if (Condition(stage, delivery.Pipeline.Triggers ?? []) is { } condition)
            {
                yaml.Append("    if: ").Append(condition).Append('\n');
            }

            yaml.Append("    runs-on: ubuntu-latest\n");
            if (stage.EnvironmentId is { } environmentId && delivery.Environments.FirstOrDefault(e => e.Id == environmentId) is { } environment)
            {
                yaml.Append("    environment: ").Append(Text(environment.Name)).Append('\n');
                if (delivery.Pipeline.Triggers is { Count: > 0 })
                {
                    // Runs can now start by themselves; two of them must not deploy the same stage at once.
                    yaml.Append("    concurrency:\n      group: ").Append("delivery-").Append(jobIds[stage.Id]).Append("\n      cancel-in-progress: false\n");
                }
            }

            if (stage.Steps.Any(s => s.Action is PipelineAction.AzureLogin or PipelineAction.AwsLogin or PipelineAction.GcpLogin))
            {
                yaml.Append("    permissions:\n      contents: read\n      id-token: write\n");
            }

            yaml.Append("    steps:\n");
            // Every job starts on a clean machine, so each installs a tool's dependencies once.
            var installed = new HashSet<PipelineTool>();
            for (int i = 0; i < stage.Steps.Count; i++)
            {
                WriteStep(yaml, stage.Steps[i], installed, Invariant($"{jobIds[stage.Id]}-{i + 1}"));
                // Cloud Run does not accept a federated identity itself, only a service account it acts as.
                if (stage.Steps[i].Action == PipelineAction.GcpLogin
                    && stage.Steps.Any(s => s.Action == PipelineAction.DeployApp && ContainerSteps.HostOf(document, s).Host == AppHost.CloudRunService))
                {
                    yaml.Append("          service_account: ${{ vars.").Append(GcpServiceAccountVariable).Append(" }}\n");
                }
            }
        }

        return yaml.ToString();
    }

    private void WriteStep(StringBuilder yaml, PipelineStep step, HashSet<PipelineTool> installed, string place)
    {
        yaml.Append("      - name: ").Append(Text(StepName(step))).Append('\n');
        if (Gap(step) is not null)
        {
            WriteUnfinished(yaml, step);
            return;
        }

        string prefix = ContainerSteps.Prefix(document, step);
        switch (step.Action)
        {
            case PipelineAction.Checkout:
                yaml.Append("        uses: ").Append(QualifiedHosting.CheckoutAction).Append('\n')
                    .Append("        with:\n          persist-credentials: false\n");
                break;
            case PipelineAction.SetupDotnet:
                yaml.Append("        uses: ").Append(QualifiedHosting.SetupDotnetAction).Append('\n')
                    .Append("        with:\n          dotnet-version: ").Append(QualifiedHosting.DotnetVersion).Append('\n');
                break;
            case PipelineAction.DotnetBuild:
                yaml.Append("        run: dotnet build --configuration Release\n");
                break;
            case PipelineAction.DotnetTest:
                yaml.Append("        run: dotnet test --configuration Release\n");
                break;
            case PipelineAction.DependencyAudit:
                // `dotnet package list --vulnerable` exits with 0 whatever it finds. Restore audits the same
                // packages and reports NU1901 to NU1904 by severity, which as errors fail the step.
                yaml.Append("        run: dotnet restore -p:NuGetAudit=true -p:NuGetAuditMode=all -p:NuGetAuditLevel=low \"-p:WarningsAsErrors=NU1900%3BNU1901%3BNU1902%3BNU1903%3BNU1904\"\n");
                break;
            case PipelineAction.SetupRuntime:
                WriteSetup(yaml, ToolOf(step));
                break;
            case PipelineAction.Build:
            case PipelineAction.Test:
            case PipelineAction.Audit:
                WriteRun(yaml, ToolCommands.For(step.Action, ToolOf(step), installed));
                break;
            case PipelineAction.AzureLogin:
                yaml.Append("        uses: ").Append(QualifiedHosting.AzureLoginAction).Append('\n')
                    .Append("        with:\n")
                    .Append("          client-id: ${{ vars.AZURE_CLIENT_ID }}\n")
                    .Append("          tenant-id: ${{ vars.AZURE_TENANT_ID }}\n")
                    .Append("          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}\n");
                break;
            case PipelineAction.AwsLogin:
                yaml.Append("        uses: ").Append(QualifiedHosting.AwsLoginAction).Append('\n')
                    .Append("        with:\n")
                    .Append("          role-to-assume: ${{ vars.").Append(AwsRoleVariable).Append(" }}\n")
                    .Append("          aws-region: ${{ vars.").Append(AwsRegionVariable).Append(" }}\n");
                break;
            case PipelineAction.GcpLogin:
                yaml.Append("        uses: ").Append(QualifiedHosting.GcpLoginAction).Append('\n')
                    .Append("        with:\n")
                    .Append("          project_id: ${{ vars.").Append(GcpProjectVariable).Append(" }}\n")
                    .Append("          workload_identity_provider: ${{ vars.").Append(GcpProviderVariable).Append(" }}\n");
                break;
            case PipelineAction.DeployInfrastructure:
                yaml.Append("        run: az deployment group create --resource-group \"$").Append(ResourceGroupVariable)
                    .Append("\" --template-file infra/main.bicep --parameters infra/main.bicepparam\n")
                    .Append("        env:\n")
                    .Append("          ").Append(ResourceGroupVariable).Append(": ${{ vars.").Append(ResourceGroupVariable).Append(" }}\n");
                foreach (TemplateParameter parameter in templateParameters)
                {
                    string source = parameter.Secure ? "secrets" : "vars";
                    yaml.Append("          ").Append(parameter.EnvironmentVariable).Append(": ${{ ").Append(source).Append('.').Append(parameter.EnvironmentVariable).Append(" }}\n");
                }

                break;
            case PipelineAction.Run:
                yaml.Append("        # Custom command from the design, not verified.\n")
                    .Append("        run: ").Append(Escape.YamlString(step.Command ?? string.Empty)).Append('\n');
                break;
            case PipelineAction.SecretScan:
                yaml.Append("        run: docker run --rm --volume \"$PWD:/src:ro\" ").Append(QualifiedHosting.GitleaksImage).Append(" dir /src --redact --no-banner\n");
                break;
            case PipelineAction.ImageBuild:
                yaml.Append("        run: docker build --file \"$DOCKERFILE\" --tag \"$IMAGE:$GITHUB_SHA\" .\n");
                WriteVariables(yaml, ("DOCKERFILE", prefix + "DOCKERFILE"), ("IMAGE", prefix + "IMAGE_REPOSITORY"));
                break;
            case PipelineAction.ImageScan:
                WriteRun(yaml, [SaveImage, $"docker run --rm --volume \"$RUNNER_TEMP/image.tar:/image.tar:ro\" {QualifiedHosting.OsvScannerImage} scan image --archive /image.tar"]);
                WriteVariables(yaml, ("IMAGE", prefix + "IMAGE_REPOSITORY"));
                break;
            case PipelineAction.BillOfMaterials:
                string list = $"bill-of-materials-{place}{(prefix.Length > 0 ? "-" + prefix[..^1].Replace('_', '-').ToLowerInvariant() : string.Empty)}";
                WriteRun(yaml, [SaveImage, $"docker run --rm --volume \"$RUNNER_TEMP/image.tar:/image.tar:ro\" {QualifiedHosting.SyftImage} scan docker-archive:/image.tar --output spdx-json > \"$RUNNER_TEMP/{list}.spdx.json\""]);
                WriteVariables(yaml, ("IMAGE", prefix + "IMAGE_REPOSITORY"));
                yaml.Append("      - name: \"Keep the bill of materials\"\n        uses: ").Append(QualifiedHosting.UploadArtifactAction)
                    .Append("\n        with:\n          name: ").Append(list)
                    .Append("\n          path: ${{ runner.temp }}/").Append(list).Append(".spdx.json\n          if-no-files-found: error\n");
                break;
            case PipelineAction.ImagePush:
                WriteRun(yaml, [RegistryLogin(), "docker push \"$IMAGE:$GITHUB_SHA\""]);
                WriteVariables(yaml, ("IMAGE", prefix + "IMAGE_REPOSITORY"));
                break;
            case PipelineAction.DeployApp:
                WriteDeployment(yaml, ContainerSteps.HostOf(document, step).Host!.Value, prefix, place);
                break;
            default:
                throw new InvalidOperationException($"Unexpected pipeline action {step.Action}.");
        }
    }

    private const string SaveImage = "docker save \"$IMAGE:$GITHUB_SHA\" --output \"$RUNNER_TEMP/image.tar\"";

    // The registry's address is the part of the image's name before the first slash.
    private string RegistryLogin() => document.Design.Delivery.Target switch
    {
        DeliveryTarget.Azure => "az acr login --name \"${IMAGE%%.*}\"",
        DeliveryTarget.Aws => "aws ecr get-login-password | docker login --username AWS --password-stdin \"${IMAGE%%/*}\"",
        DeliveryTarget.Gcp => "gcloud auth configure-docker \"${IMAGE%%/*}\" --quiet",
        _ => throw new InvalidOperationException("The registry is not known without a cloud."),
    };

    private static void WriteDeployment(StringBuilder yaml, AppHost host, string prefix, string place)
    {
        switch (host)
        {
            case AppHost.ContainerApp:
                yaml.Append("        run: az containerapp update --name \"$SERVICE\" --resource-group \"$").Append(ResourceGroupVariable).Append("\" --image \"$IMAGE:$GITHUB_SHA\"\n");
                WriteVariables(yaml, ("SERVICE", prefix + "SERVICE"), (ResourceGroupVariable, ResourceGroupVariable), ("IMAGE", prefix + "IMAGE_REPOSITORY"));
                break;
            case AppHost.CloudRunService:
                yaml.Append("        run: gcloud run services update \"$SERVICE\" --region \"$").Append(GcpRegionVariable).Append("\" --project \"$").Append(GcpProjectVariable).Append("\" --image \"$IMAGE:$GITHUB_SHA\"\n");
                WriteVariables(yaml, ("SERVICE", prefix + "SERVICE"), (GcpRegionVariable, GcpRegionVariable), (GcpProjectVariable, GcpProjectVariable), ("IMAGE", prefix + "IMAGE_REPOSITORY"));
                break;
            case AppHost.EcsService:
                // The running task definition with only its image changed.
                string id = "task-" + place;
                yaml.Append("        id: ").Append(id).Append("\n        uses: ").Append(QualifiedHosting.EcsRenderAction)
                    .Append("\n        with:\n          task-definition-family: ${{ vars.").Append(prefix).Append("TASK_FAMILY }}")
                    .Append("\n          container-name: ${{ vars.").Append(prefix).Append("CONTAINER }}")
                    .Append("\n          image: ${{ vars.").Append(prefix).Append("IMAGE_REPOSITORY }}:${{ github.sha }}\n")
                    .Append("      - name: \"Update the ECS service\"\n        uses: ").Append(QualifiedHosting.EcsDeployAction)
                    .Append("\n        with:\n          task-definition: ${{ steps.").Append(id).Append(".outputs.task-definition }}")
                    .Append("\n          cluster: ${{ vars.").Append(EcsClusterVariable).Append(" }}")
                    .Append("\n          service: ${{ vars.").Append(prefix).Append("SERVICE }}")
                    .Append("\n          wait-for-service-stability: true\n");
                break;
            default:
                throw new ArgumentOutOfRangeException(nameof(host));
        }
    }

    // A step that stops the run until someone writes it. The script holds the catalog's words or a well-formed id, never the
    // designer's text.
    private static void WriteUnfinished(StringBuilder yaml, PipelineStep step) =>
        yaml.Append("        run: |\n          echo \"::error::This step is not written yet: ")
            .Append(PlanLabels.StepAction(step.Action))
            .Append(". Replace it, or remove it.\"\n          exit 1\n");

    private static void WriteVariables(StringBuilder yaml, params ReadOnlySpan<(string Name, string Variable)> variables)
    {
        yaml.Append("        env:\n");
        foreach ((string name, string variable) in variables)
        {
            yaml.Append("          ").Append(name).Append(": ${{ vars.").Append(variable).Append(" }}\n");
        }
    }

    private static void WriteTriggers(StringBuilder yaml, IReadOnlyList<PipelineTrigger> triggers)
    {
        if (triggers.Count == 0)
        {
            yaml.Append("on:\n  workflow_dispatch:\n");
            return;
        }

        yaml.Append("on:\n");
        PipelineTrigger? pushed = triggers.FirstOrDefault(t => t.Kind == PipelineTriggerKind.BranchUpdated);
        PipelineTrigger? tagged = triggers.FirstOrDefault(t => t.Kind == PipelineTriggerKind.TagCreated);
        if (triggers.FirstOrDefault(t => t.Kind == PipelineTriggerKind.ChangeProposed) is { } proposed)
        {
            yaml.Append("  pull_request:\n");
            WritePatterns(yaml, "branches", proposed.Branches);
        }

        if (pushed is not null || tagged is not null)
        {
            // Both are pushes to GitHub. With only one of the two filters, the other kind does not start
            // a run, so a filter that allows everything stands for a trigger without limits.
            yaml.Append("  push:\n");
            WritePatterns(yaml, "branches", pushed is null ? null : pushed.Branches ?? ["**"]);
            WritePatterns(yaml, "tags", tagged is null ? null : tagged.Tags ?? ["**"]);
        }

        if (triggers.FirstOrDefault(t => t.Kind == PipelineTriggerKind.Schedule)?.Schedule is { } schedule)
        {
            yaml.Append("  schedule:\n    - cron: ").Append(Escape.YamlString(schedule)).Append('\n');
        }

        if (triggers.Any(t => t.Kind == PipelineTriggerKind.Manual))
        {
            yaml.Append("  workflow_dispatch:\n");
        }
    }

    private static void WritePatterns(StringBuilder yaml, string key, IReadOnlyList<string>? patterns)
    {
        if (patterns is { Count: > 0 })
        {
            yaml.Append("    ").Append(key).Append(": [").Append(string.Join(", ", patterns.Select(Escape.YamlString))).Append("]\n");
        }
    }

    /// <summary>The job's <c>if</c>, or null when it runs for every trigger after success.</summary>
    private static string? Condition(PipelineStage stage, IReadOnlyList<PipelineTrigger> triggers)
    {
        // Without a status function GitHub adds success(), which skips a job after a failed or skipped one.
        string? after = stage.RunWhen switch
        {
            // failure() is also true when a job further back failed. A rollback must not start for a deployment
            // that never ran, so one of the stages this one waits for has to be the one that failed.
            StageCondition.Failure => "failure() && contains(needs.*.result, 'failure')",
            StageCondition.Always => "!cancelled()",
            _ => null,
        };
        PipelineTriggerKind[] kinds = [.. triggers.Select(t => t.Kind).Where(k => stage.RunsOn?.Contains(k) == true)];
        string? on = stage.RunsOn is null || kinds.Length == triggers.Count ? null : kinds is [var only] ? Event(only) : string.Join(" || ", kinds.Select(k => $"({Event(k)})"));
        // An expression that starts with an exclamation mark would be a YAML tag, so it needs its braces.
        return (after, on is "" ? "false" : on) switch
        {
            (null, null) => null,
            (null, _) => on,
            (_, null) => $"${{{{ {after} }}}}",
            _ => $"${{{{ {after} && ({on}) }}}}",
        };
    }

    private static string Event(PipelineTriggerKind kind) => kind switch
    {
        PipelineTriggerKind.ChangeProposed => "github.event_name == 'pull_request'",
        PipelineTriggerKind.BranchUpdated => "github.event_name == 'push' && github.ref_type == 'branch'",
        PipelineTriggerKind.TagCreated => "github.event_name == 'push' && github.ref_type == 'tag'",
        PipelineTriggerKind.Schedule => "github.event_name == 'schedule'",
        PipelineTriggerKind.Manual => "github.event_name == 'workflow_dispatch'",
        _ => throw new ArgumentOutOfRangeException(nameof(kind)),
    };

    // Steps for several components would otherwise look the same in the run.
    private string StepName(PipelineStep step) =>
        step.Name ?? PlanLabels.Step(step.Action, step.Tool) + (document.Nodes.FirstOrDefault(n => n.Id == step.NodeId) is { } node ? ": " + node.Name : string.Empty);

    private static string Text(string text) => Escape.YamlString(text.Replace("${{", "$ {{", StringComparison.Ordinal));

    // The workflow is available only when each of these steps names its tool.
    private static PipelineTool ToolOf(PipelineStep step) => step.Tool ?? throw new InvalidOperationException($"Pipeline action {step.Action} has no build tool.");

    private void WriteSetup(StringBuilder yaml, PipelineTool tool)
    {
        string version = PipelineLanguage.SetupRuntime(document, PipelineLanguage.Of(tool)).SetupVersion
            ?? throw new InvalidOperationException($"The catalog has no version to set up for {tool}.");
        (string action, string[] inputs) = tool switch
        {
            PipelineTool.Npm => (QualifiedHosting.SetupNodeAction, [$"node-version: \"{version}\"", "package-manager-cache: false"]),
            PipelineTool.Pnpm => (QualifiedHosting.SetupPnpmAction, [$"runtime: node@{version}", "install: false"]),
            PipelineTool.Pip => (QualifiedHosting.SetupPythonAction, [$"python-version: \"{version}\""]),
            PipelineTool.Uv => (QualifiedHosting.SetupUvAction, [$"python-version: \"{version}\"", "enable-cache: false"]),
            PipelineTool.Maven or PipelineTool.Gradle => (QualifiedHosting.SetupJavaAction, new[] { $"distribution: {QualifiedHosting.JavaDistribution}", $"java-version: \"{version}\"" }),
            _ => throw new InvalidOperationException($"Unexpected build tool {tool}."),
        };
        yaml.Append("        uses: ").Append(action).Append("\n        with:\n");
        foreach (string input in inputs)
        {
            yaml.Append("          ").Append(input).Append('\n');
        }
    }

    private static void WriteRun(StringBuilder yaml, IReadOnlyList<string> commands)
    {
        if (commands.Count == 1)
        {
            yaml.Append("        run: ").Append(commands[0]).Append('\n');
            return;
        }

        yaml.Append("        run: |\n");
        foreach (string command in commands)
        {
            yaml.Append("          ").Append(command).Append('\n');
        }
    }

    /// <summary>Job ids from stage names: lowercase, starting with a letter, unique in document order.</summary>
    private static Dictionary<string, string> JobIds(IReadOnlyList<PipelineStage> stages)
    {
        var ids = new Dictionary<string, string>(StringComparer.Ordinal);
        var used = new HashSet<string>(StringComparer.Ordinal);
        foreach (PipelineStage stage in stages)
        {
            string slug = Names.SlugFromText(stage.Name, "stage");
            if (!char.IsAsciiLetterLower(slug[0]))
            {
                slug = "stage-" + slug;
            }

            string candidate = slug;
            for (int n = 2; !used.Add(candidate); n++)
            {
                candidate = slug + "-" + n.ToString(System.Globalization.CultureInfo.InvariantCulture);
            }

            ids.TryAdd(stage.Id, candidate);
        }

        return ids;
    }

}
