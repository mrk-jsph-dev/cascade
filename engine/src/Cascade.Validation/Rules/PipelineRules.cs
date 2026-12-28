using Cascade.Catalog;
using static System.FormattableString;

namespace Cascade.Validation.Rules;

internal sealed class SkippedStageRule() : ValidationRule(
    "CAS-W013",
    "Stage waits for one that does not run",
    RuleScope.Model,
    IssueSeverity.Warning,
    "A stage is skipped when a stage it waits for did not run. If the two run for different triggers, the later one never runs for some of its own.")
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
    "A proposed change has not been reviewed yet. A stage that deploys it runs unreviewed code with the access of the environment.")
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
    "A stage that runs only after a failure reacts to the stages it waits for. Without any, it never runs.")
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
    "The design names a pipeline step that this version does not know, for example because it was made with a newer one. The plan can only repeat its name.")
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
