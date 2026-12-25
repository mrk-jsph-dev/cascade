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

            if (stage.Steps.Any(s => s.Action is PipelineAction.AzureLogin or PipelineAction.AwsLogin))
            {
                yaml.Append("    permissions:\n      contents: read\n      id-token: write\n");
            }

            yaml.Append("    steps:\n");
            foreach (PipelineStep step in stage.Steps)
            {
                WriteStep(yaml, step);
            }
        }

        return yaml.ToString();
    }

    private void WriteStep(StringBuilder yaml, PipelineStep step)
    {
        yaml.Append("      - name: ").Append(Escape.YamlString(step.Name ?? PlanLabels.StepAction(step.Action))).Append('\n');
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
