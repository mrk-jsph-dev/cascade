using static System.FormattableString;

namespace Cascade.Validation.Rules;

internal sealed class PipelineCycleRule() : ValidationRule(
    "CAS-E014",
    "Pipeline stages wait for each other",
    RuleScope.Model,
    IssueSeverity.Error,
    "A stage runs only after the stages it waits for. When stages wait for each other in a loop, none of them can start.",
    DesignArea.Pipeline)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<PipelineStage> stages = context.Document.Design.Delivery.Pipeline.Stages;
        var index = new Dictionary<string, int>(StringComparer.Ordinal);
        for (int s = 0; s < stages.Count; s++)
        {
            index.TryAdd(stages[s].Id, s);
        }

        // Depth-first search in document order, so the stage reported for a loop does not depend on
        // dictionary enumeration. State: 0 unvisited, 1 on the current path, 2 finished.
        int[] state = new int[stages.Count];
        var reported = new HashSet<int>();
        for (int s = 0; s < stages.Count; s++)
        {
            Visit(s);
        }

        void Visit(int s)
        {
            if (state[s] != 0)
            {
                return;
            }

            state[s] = 1;
            foreach (string dependency in stages[s].DependsOn)
            {
                if (!index.TryGetValue(dependency, out int d))
                {
                    continue;
                }

                if (state[d] == 1)
                {
                    if (reported.Add(s))
                    {
                        report.AddForNode(
                            $"Stage {stages[s].Name} waits for {stages[d].Name}, which already waits for it, so neither can start.",
                            null,
                            Invariant($"/design/delivery/pipeline/stages/{s}/dependsOn"));
                    }
                }
                else
                {
                    Visit(d);
                }
            }

            state[s] = 2;
        }
    }
}

internal sealed class DeployWithoutEnvironmentRule() : ValidationRule(
    "CAS-W009",
    "Deploy stage has no environment",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A deploy stage without an environment does not say where it deploys, so the coding agent would have to guess its target, approvals and settings.",
    DesignArea.Pipeline)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<PipelineStage> stages = context.Document.Design.Delivery.Pipeline.Stages;
        for (int s = 0; s < stages.Count; s++)
        {
            if (stages[s] is { Kind: PipelineStageKind.Deploy, EnvironmentId: null })
            {
                report.AddForNode($"Stage {stages[s].Name} deploys but does not name an environment.", null, Invariant($"/design/delivery/pipeline/stages/{s}/environmentId"));
            }
        }
    }
}

internal sealed class ProductionWithoutApprovalRule() : ValidationRule(
    "CAS-W010",
    "Production deploys without approval",
    RuleScope.Model,
    IssueSeverity.Warning,
    "Without a manual approval, every pipeline run that reaches the deploy stage changes production. An approval lets a person check the change first.",
    DesignArea.Pipeline,
    ["https://github.com/OWASP/www-project-top-10-ci-cd-security-risks/blob/main/CICD-SEC-01-Insufficient-Flow-Control-Mechanisms.md"],
    "2026-12-28")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        Delivery delivery = context.Document.Design.Delivery;
        for (int s = 0; s < delivery.Pipeline.Stages.Count; s++)
        {
            PipelineStage stage = delivery.Pipeline.Stages[s];
            if (stage.EnvironmentId is { } id
                && delivery.Environments.FirstOrDefault(e => e.Id == id) is { Kind: EnvironmentKind.Production, Approval: ApprovalPolicy.None } environment)
            {
                report.AddForNode($"Stage {stage.Name} deploys to {environment.Name} (production) without a manual approval.", null, Invariant($"/design/delivery/pipeline/stages/{s}/environmentId"));
            }
        }
    }
}
