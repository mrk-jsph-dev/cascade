// What an issue blocks, and how to look up the descriptor that explains it. Severity and scope come
// from the engine; this module only interprets them, so the panels, the Lab's run button and the
// Code scaffold page, design readiness and the rule reference agree on which issues stop which step.
import type { IssueSeverity, RuleDescriptor, RuleScope } from '~/engine/protocol'

export interface IssueKind {
  severity: IssueSeverity
  /** Absent for compatibility issues, which all concern generation. */
  scope?: RuleScope
}

/**
 * Errors in the design itself make the design a blocking contradiction, which stops the plan
 * package. The engine's `PlanReadiness` applies the same rule, and the shared readiness fixtures
 * hold the two together.
 */
export function blocksPlan(issue: IssueKind): boolean {
  return issue.severity === 'error' && issue.scope === 'model'
}

/** Errors in the design itself or in what the generator needs stop code generation. */
export function blocksGeneration(issue: IssueKind): boolean {
  return issue.severity === 'error' && (issue.scope === undefined || issue.scope === 'model' || issue.scope === 'generation')
}

/** Errors in the design itself or in the simulation's inputs stop simulation runs. */
export function blocksSimulation(issue: IssueKind): boolean {
  return issue.severity === 'error' && (issue.scope === 'model' || issue.scope === 'simulation')
}

export type RuleIndex = ReadonlyMap<string, RuleDescriptor>

/** Descriptors by code, from both catalogs. Codes are unique across them (asserted in the engine tests). */
export function indexRules(rules: { validation: readonly RuleDescriptor[], compatibility: readonly RuleDescriptor[] }): RuleIndex {
  return new Map([...rules.validation, ...rules.compatibility].map(rule => [rule.code, rule]))
}
