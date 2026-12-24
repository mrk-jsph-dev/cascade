using Cascade.Planning.Package;
using M = Cascade.Planning.Package.MarkdownText;

namespace Cascade.Planning.References;

/// <summary>The README that explains where the reference files go, what they need and what they leave out.</summary>
internal static class ReferenceReadme
{
    /// <summary>Validator versions that references generated from representative designs are checked with; the delivery-references workflow pins the same versions.</summary>
    public const string Validators = "Bicep CLI 0.49.2 and actionlint 1.7.12";

    /// <param name="document">The design.</param>
    /// <param name="templateParameters">Parameters of the included template; empty when it is not included.</param>
    /// <param name="pipeline">Whether the workflow is included.</param>
    /// <param name="workflowParameters">Template parameters the workflow's deploy step passes, or null when it has no deploy step.</param>
    public static string Write(CascadeDocument document, IReadOnlyList<TemplateParameter> templateParameters, bool pipeline, IReadOnlyList<TemplateParameter>? workflowParameters)
    {
        bool infrastructure = templateParameters.Count > 0;
        bool signsIn = pipeline && document.Design.Delivery.Pipeline.Stages.Any(s => s.Steps.Any(t => t.Action == PipelineAction.AzureLogin));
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

        md.Line().Heading(2, "Check before use")
            .Paragraph($"These files have not been checked. Run these first, for example with {Validators}:");
        if (infrastructure)
        {
            md.Bullet($"{M.Id("bicep build infra/main.bicep")} and {M.Id("bicep lint infra/main.bicep")}")
                .Bullet($"{M.Id("bicep build-params infra/main.bicepparam")}, with the environment variables below set");
        }

        if (pipeline)
        {
            md.Bullet(M.Id("actionlint .github/workflows/delivery.yml"));
        }

        md.Line();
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

        foreach (TemplateParameter parameter in infrastructure ? templateParameters : workflowParameters ?? [])
        {
            rows.Add((parameter.EnvironmentVariable, parameter.Secure ? "Secret" : "Variable", $"{M.Text(parameter.Description)} Template parameter {M.Id(parameter.Name)}."));
        }

        if (rows.Count > 0)
        {
            md.Heading(2, "Placeholders")
                .Paragraph(pipeline
                    ? "Names are placeholders: rename them consistently if the repository uses others. The workflow reads each from a GitHub variable or secret of the same name; set environment-specific values on the GitHub environment."
                    : "Names are placeholders: rename them consistently if the repository uses others. Set each as an environment variable before building or deploying with the parameters file.")
                .Line("| Name | Kind | What it is |")
                .Line("|---|---|---|");
            foreach ((string variable, string source, string description) in rows)
            {
                md.Line($"| {M.Id(variable)} | {source} | {description} |");
            }

            md.Line();
        }

        md.Heading(2, "Not included")
            .Bullet("Network isolation, firewall rules and private endpoints. The services keep their default network access until you configure it.")
            .Bullet("Role assignments for the container apps' managed identities, and registry credentials for private images.")
            .Bullet("Application settings, connection strings and secrets for the components.");
        if (document.Nodes.Any(PlanDocuments.IsAi))
        {
            md.Bullet("The AI components of the design (model providers and gateways, vector indexes, agents and tool servers). There is no example for them here.");
        }

        if (pipeline)
        {
            md.Bullet("Triggers: the workflow runs only when dispatched manually. Add the triggers the repository uses.")
                .Bullet("Approvals: GitHub applies a manual approval through the environment's protection rules (repository settings), not through the workflow file.");
            if (signsIn)
            {
                md.Bullet("The federated credential that lets the workflow sign in to Azure with OpenID Connect.");
            }
        }

        return md.ToString();
    }
}
