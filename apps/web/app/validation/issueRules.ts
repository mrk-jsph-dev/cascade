// What an issue blocks, and how to look up the descriptor that explains it. Severity and scope come
// from the engine; this module only interprets them, so the panels, the Lab's run button, design
// readiness and the rule reference agree on which issues stop which step.
import type { IssueSeverity, RuleDescriptor, RuleScope } from '~/engine/protocol'

export interface IssueKind {
  severity: IssueSeverity
  scope: RuleScope
}

/**
 * Errors in the design itself make the design a blocking contradiction, which stops the plan
 * package. The engine's `PlanReadiness` applies the same rule, and the shared readiness fixtures
 * hold the two together.
 */
export function blocksPlan(issue: IssueKind): boolean {
  return issue.severity === 'error' && issue.scope === 'model'
}

/** Errors in the design itself or in the simulation's inputs stop simulation runs. */
export function blocksSimulation(issue: IssueKind): boolean {
  return issue.severity === 'error' && (issue.scope === 'model' || issue.scope === 'simulation')
}

export type RuleIndex = ReadonlyMap<string, RuleDescriptor>

/** Descriptors by code. Codes are unique (asserted in the engine tests). */
export function indexRules(rules: { validation: readonly RuleDescriptor[] }): RuleIndex {
  return new Map(rules.validation.map(rule => [rule.code, rule]))
}
