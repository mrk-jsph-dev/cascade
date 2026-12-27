// The editable form of a pipeline design. The platform is a string so it binds to a select: a value the
// user confirms, "proposed" (keep a proposal from an import as it is, still unconfirmed),
// "unresolved" or "delegated". A proposal is never confirmed or dropped unless the user changes it.
import type { Decision, Delivery, DeliveryEnvironment, PipelineStage } from '@cascade/model'
import { displayName, statement } from './fieldRules'

/**
 * A deep copy of plain document data. structuredClone refuses Vue's reactive proxies (it throws a
 * DataCloneError), and the dialog's draft is reactive, so the copy goes through JSON instead.
 */
function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export const PROPOSED = 'proposed'
export const UNRESOLVED = 'unresolved'
export const DELEGATED = 'delegated'

export const MAX_ENVIRONMENTS = 8
export const MAX_STAGES = 12
export const MAX_STEPS = 20

export interface DeliveryDraft {
  environments: DeliveryEnvironment[]
  platform: string
  platformProposal?: { platform: Delivery['pipeline']['platform'], decision: Decision }
  stages: PipelineStage[]
}

export function draftFrom({ environments, pipeline }: Delivery): DeliveryDraft {
  const { platform, platformDecision } = pipeline
  return {
    environments: copy(environments),
    platform: platformDecision.status === 'proposed' ? PROPOSED : platformDecision.status === 'confirmed' ? platform ?? UNRESOLVED : platformDecision.status,
    ...(platformDecision.status === 'proposed' ? { platformProposal: { platform, decision: platformDecision } } : {}),
    stages: copy(pipeline.stages),
  }
}

/** The pipeline's platform and its decision, as the draft has them. */
function platformFrom(draft: DeliveryDraft): Pick<Delivery['pipeline'], 'platform' | 'platformDecision'> {
  if (draft.platform === PROPOSED && draft.platformProposal) {
    const { platform, decision } = draft.platformProposal
    return { ...(platform ? { platform } : {}), platformDecision: decision }
  }
  if (draft.platform === 'github-actions') return { platform: 'github-actions', platformDecision: { status: 'confirmed', source: 'user' } }
  return { platformDecision: { status: draft.platform === DELEGATED ? 'delegated' : 'unresolved' } }
}

/**
 * `delivery` with the draft's environments and pipeline. The cloud and its services are edited on the
 * Cloud page, so they stay; what they say about a removed environment goes with it.
 */
export function deliveryFrom(draft: DeliveryDraft, delivery: Delivery): Delivery {
  return {
    ...withEnvironments(delivery, copy(draft.environments)),
    pipeline: { ...platformFrom(draft), stages: copy(draft.stages) },
  }
}

/** `delivery` with these environments, without references to the ones removed. */
export function withEnvironments(delivery: Delivery, environments: DeliveryEnvironment[]): Delivery {
  const ids = new Set(environments.map(e => e.id))
  return {
    ...delivery,
    environments,
    services: delivery.services.map(s => (s.environments.every(e => ids.has(e.environmentId)) ? s : { ...s, environments: s.environments.filter(e => ids.has(e.environmentId)) })),
    pipeline: {
      ...delivery.pipeline,
      stages: delivery.pipeline.stages.map((stage) => {
        if (stage.environmentId === undefined || ids.has(stage.environmentId)) return stage
        const { environmentId: _gone, ...rest } = stage
        return rest
      }),
    },
  }
}

export interface DraftProblem {
  /** Field key, e.g. `env:<id>:name`, `stage:<id>:name`, `step:<stageId>:<stepId>`. */
  key: string
  message: string
}

/** Environment names that cannot be used, by field key. */
export function environmentProblems(environments: readonly DeliveryEnvironment[]): DraftProblem[] {
  const problems: DraftProblem[] = []
  const names = new Set<string>()
  for (const env of environments) {
    const name = env.name.trim()
    const message = displayName(name) ?? (names.has(name.toLowerCase()) ? 'Another environment already uses this name.' : null)
    if (message) problems.push({ key: `env:${env.id}:name`, message })
    names.add(name.toLowerCase())
  }
  return problems
}

/** Everything that would stop the draft from being applied, with the field it belongs to. */
export function draftProblems(draft: DeliveryDraft): DraftProblem[] {
  const problems = environmentProblems(draft.environments)
  const stageNames = new Set<string>()
  for (const stage of draft.stages) {
    const message = displayName(stage.name.trim()) ?? (stageNames.has(stage.name.trim().toLowerCase()) ? 'Another stage already uses this name.' : null)
    if (message) problems.push({ key: `stage:${stage.id}:name`, message })
    stageNames.add(stage.name.trim().toLowerCase())
    for (const step of stage.steps) {
      if (step.action !== 'run') continue
      const commandProblem = statement(step.command ?? '')
      if (commandProblem) problems.push({ key: `step:${stage.id}:${step.id}`, message: commandProblem.replace('Enter some text.', 'Enter the command to run.') })
    }
  }
  return problems
}

/** Trims the names the user typed; the stored names never carry surrounding spaces. */
export function normalizeDraft(draft: DeliveryDraft): void {
  for (const env of draft.environments) env.name = env.name.trim()
  for (const stage of draft.stages) {
    stage.name = stage.name.trim()
    for (const step of stage.steps) {
      if (step.action === 'run') step.command = (step.command ?? '').trim()
    }
  }
}

/** Stages `stageId` may wait for: every other stage that does not already wait for it, directly or not. */
export function dependencyCandidates(stages: readonly PipelineStage[], stageId: string): PipelineStage[] {
  const waitsFor = new Map(stages.map(s => [s.id, s.dependsOn]))
  const reaches = (from: string, seen = new Set<string>()): boolean => {
    if (from === stageId) return true
    if (seen.has(from)) return false
    seen.add(from)
    return (waitsFor.get(from) ?? []).some(next => reaches(next, seen))
  }
  return stages.filter(s => s.id !== stageId && !reaches(s.id))
}

/**
 * Stages in rows for the flow: each row holds the stages whose dependencies all sit in earlier
 * rows, in document order. A stage caught in a cycle (which validation reports) goes in a last row.
 */
export function stageColumns(stages: readonly PipelineStage[]): PipelineStage[][] {
  const placed = new Set<string>()
  const ids = new Set(stages.map(s => s.id))
  const columns: PipelineStage[][] = []
  let remaining = [...stages]
  while (remaining.length > 0) {
    const ready = remaining.filter(s => s.dependsOn.every(d => placed.has(d) || !ids.has(d)))
    if (ready.length === 0) {
      columns.push(remaining)
      break
    }
    columns.push(ready)
    for (const s of ready) placed.add(s.id)
    remaining = remaining.filter(s => !placed.has(s.id))
  }
  return columns
}
