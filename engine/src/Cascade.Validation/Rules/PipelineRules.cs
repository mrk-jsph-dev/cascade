using Cascade.Catalog;
using static System.FormattableString;

namespace Cascade.Validation.Rules;

internal sealed class SkippedStageRule() : ValidationRule(
    "CAS-W013",
    "Stage waits for one that does not run",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A stage is skipped when a stage it waits for did not run. If the two run for different triggers, the later one never runs for some of its own.",
    DesignArea.Pipeline,
    ["https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax"],
    "2026-12-28")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        PipelineDesign pipeline = context.Document.Design.Delivery.Pipeline;
        PipelineTriggerKind[] triggers = [.. (pipeline.Triggers ?? []).Select(t => t.Kind)];
        for (int s = 0; s < pipeline.Stages.Count; s++)
        {
            PipelineStage stage = pipeline.Stages[s];
            if (stage.RunWhen == StageCondition.Always)
            {
                continue;
            }

            foreach (PipelineStage waited in pipeline.Stages.Where(w => w.Id != stage.Id && stage.DependsOn.Contains(w.Id)))
            {
                string? reason = triggers.Any(t => RunsFor(stage, t) && !RunsFor(waited, t)) ? "does not run for all of the same triggers"
                    : stage.RunWhen is null && waited.RunWhen == StageCondition.Failure ? "runs only after a failure"
                    : null;
                if (reason is not null)
                {
                    report.AddForNode($"Stage {stage.Name} waits for {waited.Name}, which {reason}. {stage.Name} is skipped whenever {waited.Name} is.", null, Invariant($"/design/delivery/pipeline/stages/{s}/runsOn"));
                }
            }
        }
    }

    private static bool RunsFor(PipelineStage stage, PipelineTriggerKind trigger) => stage.RunsOn is null || stage.RunsOn.Contains(trigger);
}

internal sealed class DeployOnProposedChangeRule() : ValidationRule(
    "CAS-W014",
    "Proposed changes are deployed",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A proposed change has not been reviewed yet. A stage that deploys it runs unreviewed code with the access of the environment.",
    DesignArea.Pipeline)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        PipelineDesign pipeline = context.Document.Design.Delivery.Pipeline;
        if (pipeline.Triggers?.Any(t => t.Kind == PipelineTriggerKind.ChangeProposed) != true)
        {
            return;
        }

        for (int s = 0; s < pipeline.Stages.Count; s++)
        {
            PipelineStage stage = pipeline.Stages[s];
            if (stage.Kind == PipelineStageKind.Deploy && (stage.RunsOn is null || stage.RunsOn.Contains(PipelineTriggerKind.ChangeProposed)))
            {
                report.AddForNode($"Stage {stage.Name} deploys changes that are only proposed. Choose which triggers it runs for.", null, Invariant($"/design/delivery/pipeline/stages/{s}/runsOn"));
            }
        }
    }
}

internal sealed class FailureStageWaitsForNothingRule() : ValidationRule(
    "CAS-W015",
    "Failure stage waits for nothing",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A stage that runs only after a failure reacts to the stages it waits for. Without any, it never runs.",
    DesignArea.Pipeline)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<PipelineStage> stages = context.Document.Design.Delivery.Pipeline.Stages;
        for (int s = 0; s < stages.Count; s++)
        {
            if (stages[s] is { RunWhen: StageCondition.Failure, DependsOn.Count: 0 })
            {
                report.AddForNode($"Stage {stages[s].Name} runs only after a failure but waits for no stage, so it never runs.", null, Invariant($"/design/delivery/pipeline/stages/{s}/dependsOn"));
            }
        }
    }
}

internal sealed class UnknownPracticeRule() : ValidationRule(
    "CAS-W016",
    "Unknown pipeline step",
    RuleScope.Model,
    IssueSeverity.Warning,
    "The design names a pipeline step that this version does not know, for example because it was made with a newer one. The plan can only repeat its name.",
    DesignArea.Pipeline)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<PipelineStage> stages = context.Document.Design.Delivery.Pipeline.Stages;
        for (int s = 0; s < stages.Count; s++)
        {
            for (int t = 0; t < stages[s].Steps.Count; t++)
            {
                if (CatalogSet.Embedded.Pipeline.Find(stages[s].Steps[t].Action) is null)
                {
                    report.AddForNode($"Stage {stages[s].Name} has a step \"{stages[s].Steps[t].Action}\" that is not known.", null, Invariant($"/design/delivery/pipeline/stages/{s}/steps/{t}/action"));
                }
            }
        }
    }
}

internal sealed class StageWithoutStepsRule() : ValidationRule(
    "CAS-W020",
    "Stage has no steps",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A stage without steps does nothing, so the plan cannot say what it is for.",
    DesignArea.Pipeline)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<PipelineStage> stages = context.Document.Design.Delivery.Pipeline.Stages;
        for (int s = 0; s < stages.Count; s++)
        {
            if (stages[s].Steps.Count == 0)
            {
                report.AddForNode($"Stage {stages[s].Name} has no steps.", null, Invariant($"/design/delivery/pipeline/stages/{s}/steps"));
            }
        }
    }
}

internal sealed class DeployStageDeploysNothingRule() : ValidationRule(
    "CAS-W021",
    "Deploy stage deploys nothing",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A stage that only gets the code or signs in can succeed without changing the environment, which looks like a deployment that worked.",
    DesignArea.Pipeline)
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<PipelineStage> stages = context.Document.Design.Delivery.Pipeline.Stages;
        for (int s = 0; s < stages.Count; s++)
        {
            if (stages[s] is { Kind: PipelineStageKind.Deploy, Steps.Count: > 0 } && !PipelineFlow.Deploys(stages[s]))
            {
                report.AddForNode($"No step of stage {stages[s].Name} deploys anything.", null, Invariant($"/design/delivery/pipeline/stages/{s}/steps"));
            }
        }
    }
}

internal sealed class DeployWithoutTestRule() : ValidationRule(
    "CAS-W022",
    "Deployment does not wait for tests",
    RuleScope.Model,
    IssueSeverity.Warning,
    "Untested code can reach an environment. Microsoft advises checks before a deployment, such as code reviews and security scans, and testing in an environment that mirrors production.",
    DesignArea.Pipeline,
    ["https://learn.microsoft.com/azure/well-architected/operational-excellence/safe-deployments"],
    "2026-12-28")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<PipelineStage> stages = context.Document.Design.Delivery.Pipeline.Stages;
        for (int s = 0; s < stages.Count; s++)
        {
            if (PipelineFlow.Deploys(stages[s]) && stages[s] is { Kind: PipelineStageKind.Deploy, RunWhen: null }
                && !PipelineFlow.Before(stages, stages[s]).Append(stages[s]).Any(PipelineFlow.Tests))
            {
                report.AddForNode($"Stage {stages[s].Name} deploys without waiting for a test.", null, Invariant($"/design/delivery/pipeline/stages/{s}/dependsOn"));
            }
        }
    }
}

internal sealed class ImageNotScannedRule() : ValidationRule(
    "CAS-W023",
    "Container image is not scanned",
    RuleScope.Model,
    IssueSeverity.Warning,
    "Known vulnerabilities in an image reach every place it runs. NIST advises checks during the build that stop images with serious ones.",
    DesignArea.Pipeline,
    ["https://nvlpubs.nist.gov/nistpubs/specialpublications/nist.sp.800-190.pdf"],
    "2026-12-28")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        IReadOnlyList<PipelineStage> stages = context.Document.Design.Delivery.Pipeline.Stages;
        var scanned = new HashSet<string>(stages.SelectMany(s => s.Steps).Where(t => t.Action == PipelineAction.ImageScan).Select(t => t.NodeId ?? string.Empty), StringComparer.Ordinal);
        for (int s = 0; s < stages.Count; s++)
        {
            for (int t = 0; t < stages[s].Steps.Count; t++)
            {
                PipelineStep step = stages[s].Steps[t];
                if (step.Action == PipelineAction.ImageBuild && !scanned.Contains(step.NodeId ?? string.Empty))
                {
                    string image = step.NodeId is { } id && context.FindNode(id) is { } node ? $"the image of {node.Name}" : "a container image";
                    report.AddForNode($"Stage {stages[s].Name} builds {image}, but no step scans it.", null, Invariant($"/design/delivery/pipeline/stages/{s}/steps/{t}"));
                }
            }
        }
    }
}

internal sealed class ProductionFirstRule() : ValidationRule(
    "CAS-I006",
    "Production is the first deployment",
    RuleScope.Model,
    IssueSeverity.Info,
    "The first time a change runs in an environment is then in front of users. Microsoft advises deploying to a staging environment that mirrors production first.",
    DesignArea.Pipeline,
    ["https://learn.microsoft.com/azure/well-architected/operational-excellence/safe-deployments"],
    "2026-12-28")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        Delivery delivery = context.Document.Design.Delivery;
        IReadOnlyList<PipelineStage> stages = delivery.Pipeline.Stages;
        for (int s = 0; s < stages.Count; s++)
        {
            if (PipelineFlow.DeploysToProduction(delivery, stages[s]) is { } production
                && !PipelineFlow.Before(stages, stages[s]).Any(b => b.Kind == PipelineStageKind.Deploy && b.EnvironmentId is { } other && other != production.Id))
            {
                report.AddForNode($"Stage {stages[s].Name} deploys to {production.Name} before any other environment.", null, Invariant($"/design/delivery/pipeline/stages/{s}/dependsOn"));
            }
        }
    }
}

internal sealed class NoCheckAfterProductionRule() : ValidationRule(
    "CAS-I007",
    "Nothing checks production after a deployment",
    RuleScope.Model,
    IssueSeverity.Info,
    "A deployment can finish while the app does not work. Microsoft advises health checks during a deployment, and stopping and recovering as soon as a problem is found.",
    DesignArea.Pipeline,
    ["https://learn.microsoft.com/azure/well-architected/operational-excellence/safe-deployments"],
    "2026-12-28")
{
    public override void Evaluate(ValidationContext context, RuleReport report)
    {
        Delivery delivery = context.Document.Design.Delivery;
        IReadOnlyList<PipelineStage> stages = delivery.Pipeline.Stages;
        for (int s = 0; s < stages.Count; s++)
        {
            if (PipelineFlow.DeploysToProduction(delivery, stages[s]) is { } production
                && !PipelineFlow.Checks(stages[s])
                && !stages.Any(later => PipelineFlow.Checks(later) && PipelineFlow.Before(stages, later).Contains(stages[s])))
            {
                report.AddForNode($"No step checks {production.Name} or rolls back after stage {stages[s].Name}.", null, Invariant($"/design/delivery/pipeline/stages/{s}/steps"));
            }
        }
    }
}

/// <summary>What stages do and which of them come before a stage.</summary>
internal static class PipelineFlow
{
    // A step this version does not know, or one in the user's own words, may deploy, so it is not reported.
    private static readonly HashSet<string> NotDeploying = new(
        CatalogSet.Embedded.Pipeline.Practices
            .Where(p => p.Group is not ("deploy" or "own") && p.Id != "roll-back")
            .Select(p => p.Id)
            .Concat([PipelineAction.AzureLogin, PipelineAction.AwsLogin, PipelineAction.GcpLogin, "terraform-plan", "manual-approval"]),
        StringComparer.Ordinal);

    private static readonly HashSet<string> TestActions = new(
        CatalogSet.Embedded.Pipeline.Practices.Where(p => p.Group == "test" && p.Id != "coverage").Select(p => p.Id), StringComparer.Ordinal);

    private static readonly HashSet<string> CheckActions = new(["smoke-test", "end-to-end-test", "site-scan", "roll-back", "canary-release"], StringComparer.Ordinal);

    public static bool Deploys(PipelineStage stage) => stage.Steps.Any(t => !NotDeploying.Contains(t.Action));

    public static bool Tests(PipelineStage stage) => stage.Kind == PipelineStageKind.Test || stage.Steps.Any(t => TestActions.Contains(t.Action));

    public static bool Checks(PipelineStage stage) => stage.Steps.Any(t => CheckActions.Contains(t.Action));

    /// <summary>The production environment that <paramref name="stage"/> deploys to, or null.</summary>
    public static DeliveryEnvironment? DeploysToProduction(Delivery delivery, PipelineStage stage) =>
        stage is { Kind: PipelineStageKind.Deploy, EnvironmentId: { } id, RunWhen: null } && Deploys(stage)
            ? delivery.Environments.FirstOrDefault(e => e.Id == id && e.Kind == EnvironmentKind.Production)
            : null;

    /// <summary>Every stage that <paramref name="stage"/> waits for, directly or through others. Loops end the walk.</summary>
    public static IReadOnlyList<PipelineStage> Before(IReadOnlyList<PipelineStage> stages, PipelineStage stage)
    {
        var found = new List<PipelineStage>();
        var seen = new HashSet<string>([stage.Id], StringComparer.Ordinal);
        var pending = new Queue<string>(stage.DependsOn);
        while (pending.TryDequeue(out string? id))
        {
            if (seen.Add(id) && stages.FirstOrDefault(s => s.Id == id) is { } waited)
            {
                found.Add(waited);
                foreach (string next in waited.DependsOn)
                {
                    pending.Enqueue(next);
                }
            }
        }

        return found;
    }
}
