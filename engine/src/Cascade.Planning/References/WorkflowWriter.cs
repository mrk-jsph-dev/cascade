using System.Text;
using Cascade.Packaging;
using Cascade.Planning.Labels;

namespace Cascade.Planning.References;

/// <summary>
/// Writes the GitHub Actions reference workflow: one job per stage, in document order, with
/// <c>needs</c> from the stage dependencies and the stage's environment. It runs only on manual
/// dispatch, because Cascade does not know the repository's branches. Actions are pinned to the
/// commits <see cref="QualifiedHosting"/> lists, and only jobs that sign in to a cloud get
/// <c>id-token: write</c>.
/// </summary>
internal sealed class WorkflowWriter(CascadeDocument document, IReadOnlyList<TemplateParameter> templateParameters)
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

    public string Write()
    {
        Cascade.Model.Delivery delivery = document.Design.Delivery;
        IReadOnlyList<PipelineStage> stages = delivery.Pipeline.Stages;
        Dictionary<string, string> jobIds = JobIds(stages);
        var yaml = new StringBuilder()
            .Append("# Example workflow for the design \"").Append(Escape.CommentLine(document.Name)).Append("\".\n")
            .Append("# It is an example to adapt, not a tested pipeline. See reference/README.md.\n")
            .Append("name: ").Append(Escape.YamlString("Delivery: " + document.Name)).Append('\n')
            .Append("on:\n  workflow_dispatch:\n")
            .Append("permissions:\n  contents: read\n")
            .Append("jobs:\n");
        foreach (PipelineStage stage in stages)
        {
            yaml.Append("  ").Append(jobIds[stage.Id]).Append(":\n")
                .Append("    name: ").Append(Escape.YamlString(stage.Name)).Append('\n');
            string[] needs = [.. stage.DependsOn.Where(jobIds.ContainsKey).Select(d => jobIds[d])];
            if (needs.Length > 0)
            {
                yaml.Append("    needs: [").Append(string.Join(", ", needs)).Append("]\n");
            }

            yaml.Append("    runs-on: ubuntu-latest\n");
            if (stage.EnvironmentId is { } environmentId && delivery.Environments.FirstOrDefault(e => e.Id == environmentId) is { } environment)
            {
                yaml.Append("    environment: ").Append(Escape.YamlString(environment.Name)).Append('\n');
            }

            if (stage.Steps.Any(s => s.Action is PipelineAction.AzureLogin or PipelineAction.AwsLogin or PipelineAction.GcpLogin))
            {
                yaml.Append("    permissions:\n      contents: read\n      id-token: write\n");
            }

            yaml.Append("    steps:\n");
            // Every job starts on a clean machine, so each installs a tool's dependencies once.
            var installed = new HashSet<PipelineTool>();
            foreach (PipelineStep step in stage.Steps)
            {
                WriteStep(yaml, step, installed);
            }
        }

        return yaml.ToString();
    }

    private void WriteStep(StringBuilder yaml, PipelineStep step, HashSet<PipelineTool> installed)
    {
        yaml.Append("      - name: ").Append(Escape.YamlString(step.Name ?? PlanLabels.Step(step.Action, step.Tool))).Append('\n');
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
                yaml.Append("        run: dotnet package list --vulnerable --include-transitive\n");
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
            default:
                throw new InvalidOperationException($"Unexpected pipeline action {step.Action}.");
        }
    }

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
