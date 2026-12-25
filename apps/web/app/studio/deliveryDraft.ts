// The editable form of a delivery design. Choices are strings so they bind to selects: a value the
// user confirms, "proposed" (keep a proposal from a recommendation or import as it is, still
// unconfirmed), "unresolved", "delegated", or for hosting "none" (no entry). A proposal is never
// confirmed or dropped unless the user changes that choice.
import type {
  CascadeDocument, Decision, Delivery, DeliveryEnvironment, HostingResource, Node, PipelineStage,
} from '@cascade/model'
import { displayName, statement } from './fieldRules'
import { DELIVERY_TARGET_LABEL } from './deliveryLabels'
import { defaultIngress, hostableNodes, takesIngress } from './deliveryCommands'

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
export const NO_HOSTING = 'none'

export const MAX_ENVIRONMENTS = 8
export const MAX_STAGES = 12
export const MAX_STEPS = 20
export const MAX_REPLICAS = 1000

export interface HostingDraft {
  nodeId: string
  choice: string
  /** The stored entry when it was proposed, kept as it is while choice stays PROPOSED. */
  proposal?: HostingResource
  minReplicas: string
  maxReplicas: string
  ingress: NonNullable<HostingResource['ingress']>
}

export interface DeliveryDraft {
  /** Components in the order their stored entries had, so applying an unchanged draft changes nothing. */
  order: string[]
  target: string
  targetProposal?: { target: Delivery['target'], decision: Decision }
  environments: DeliveryEnvironment[]
  hosting: Record<string, HostingDraft>
  platform: string
  platformProposal?: { platform: Delivery['pipeline']['platform'], decision: Decision }
  stages: PipelineStage[]
}

function choiceOf(decision: Decision, value: string | undefined): string {
  if (decision.status === 'proposed') return PROPOSED
  if (decision.status === 'confirmed') return value ?? UNRESOLVED
  return decision.status
}

export function hostingDraft(node: Node, resource: HostingResource | undefined): HostingDraft {
  return {
    nodeId: node.id,
    choice: resource ? choiceOf(resource.decision, resource.mappingId) : NO_HOSTING,
    ...(resource?.decision.status === 'proposed' ? { proposal: copy(resource) } : {}),
    minReplicas: resource?.scaling ? String(resource.scaling.minReplicas) : '',
    maxReplicas: resource?.scaling ? String(resource.scaling.maxReplicas) : '',
    ingress: resource?.ingress ?? defaultIngress(node) ?? 'internal',
  }
}

export function draftFrom(delivery: Delivery, doc: CascadeDocument): DeliveryDraft {
  const resources = new Map(delivery.resources.map(r => [r.nodeId, r]))
  const { pipeline } = delivery
  return {
    order: delivery.resources.map(r => r.nodeId),
    target: choiceOf(delivery.targetDecision, delivery.target),
    ...(delivery.targetDecision.status === 'proposed' ? { targetProposal: { target: delivery.target, decision: delivery.targetDecision } } : {}),
    environments: copy(delivery.environments),
    hosting: Object.fromEntries(hostableNodes(doc).map(node => [node.id, hostingDraft(node, resources.get(node.id))])),
    platform: choiceOf(pipeline.platformDecision, pipeline.platform),
    ...(pipeline.platformDecision.status === 'proposed' ? { platformProposal: { platform: pipeline.platform, decision: pipeline.platformDecision } } : {}),
    stages: copy(pipeline.stages),
  }
}

const userDecision = (status: 'confirmed' | 'unresolved' | 'delegated'): Decision =>
  status === 'confirmed' ? { status, source: 'user' } : { status }

function openDecision(choice: string): Decision {
  return userDecision(choice === DELEGATED ? 'delegated' : 'unresolved')
}

const isOpen = (choice: string) => choice === UNRESOLVED || choice === DELEGATED

/**
 * Whether a component's hosting choice runs its container, which takes scaling and ingress settings.
 * Without the catalog's list, the components that run code are the ones hosted that way.
 */
export function runsContainer(node: Node | undefined, choice: string, containers: ReadonlySet<string> | undefined): boolean {
  if (choice === NO_HOSTING || choice === PROPOSED || isOpen(choice)) return false
  return containers ? containers.has(choice) : node !== undefined && takesIngress(node)
}

function toResource(node: Node, item: HostingDraft, containers: ReadonlySet<string> | undefined): HostingResource | undefined {
  if (item.choice === NO_HOSTING) return undefined
  if (item.choice === PROPOSED && item.proposal) return copy(item.proposal)
  if (isOpen(item.choice) || item.choice === PROPOSED) return { nodeId: node.id, decision: openDecision(item.choice) }
  const resource: HostingResource = { nodeId: node.id, mappingId: item.choice, decision: userDecision('confirmed') }
  if (runsContainer(node, item.choice, containers)) {
    if (item.minReplicas.trim() !== '' && item.maxReplicas.trim() !== '') {
      resource.scaling = { minReplicas: Number(item.minReplicas), maxReplicas: Number(item.maxReplicas) }
    }
    if (takesIngress(node)) resource.ingress = item.ingress
  }
  return resource
}

/**
 * The delivery design the draft describes: stored entries keep their order and new ones follow in
 * canvas order. Components removed from the canvas are left out. `containers` lists the hosting
 * services that run containers (containerHosting).
 */
export function deliveryFrom(draft: DeliveryDraft, doc: CascadeDocument, containers?: ReadonlySet<string>): Delivery {
  const rank = new Map(draft.order.map((id, i) => [id, i]))
  const ordered = hostableNodes(doc)
    .map((node, i) => ({ node, key: rank.get(node.id) ?? draft.order.length + i }))
    .sort((a, b) => a.key - b.key)
    .map(entry => entry.node)
  const resources = ordered.flatMap((node) => {
    const item = draft.hosting[node.id]
    const resource = item ? toResource(node, item, containers) : undefined
    return resource ? [resource] : []
  })
  const delivery: Delivery = {
    targetDecision: openDecision(UNRESOLVED),
    environments: copy(draft.environments),
    resources,
    pipeline: { platformDecision: openDecision(UNRESOLVED), stages: copy(draft.stages) },
  }
  if (draft.target === PROPOSED && draft.targetProposal) {
    delivery.targetDecision = draft.targetProposal.decision
    if (draft.targetProposal.target) delivery.target = draft.targetProposal.target
  }
  else if (Object.hasOwn(DELIVERY_TARGET_LABEL, draft.target)) {
    delivery.target = draft.target as NonNullable<Delivery['target']>
    delivery.targetDecision = userDecision('confirmed')
  }
  else delivery.targetDecision = openDecision(draft.target)

  if (draft.platform === PROPOSED && draft.platformProposal) {
    delivery.pipeline.platformDecision = draft.platformProposal.decision
    if (draft.platformProposal.platform) delivery.pipeline.platform = draft.platformProposal.platform
  }
  else if (draft.platform === 'github-actions') {
    delivery.pipeline.platform = 'github-actions'
    delivery.pipeline.platformDecision = userDecision('confirmed')
  }
  else delivery.pipeline.platformDecision = openDecision(draft.platform)
  return delivery
}

export interface DraftProblem {
  /** Field key, e.g. `env:<id>:name`, `hosting:<nodeId>:replicas`, `step:<stageId>:<stepId>`. */
  key: string
  message: string
}

function replicaProblem(item: HostingDraft): string | null {
  const min = item.minReplicas.trim()
  const max = item.maxReplicas.trim()
  if (min === '' && max === '') return null
  if (min === '' || max === '') return 'Enter both replica counts, or leave both empty.'
  const lo = Number(min)
  const hi = Number(max)
  if (!Number.isInteger(lo) || lo < 0 || lo > MAX_REPLICAS) return `Use a whole number from 0 to ${MAX_REPLICAS} for the minimum.`
  if (!Number.isInteger(hi) || hi < 1 || hi > MAX_REPLICAS) return `Use a whole number from 1 to ${MAX_REPLICAS} for the maximum.`
  return lo > hi ? 'The minimum cannot be more than the maximum.' : null
}

/** Everything that would stop the draft from being applied, with the field it belongs to. */
export function draftProblems(draft: DeliveryDraft, doc: CascadeDocument, containers?: ReadonlySet<string>): DraftProblem[] {
  const problems: DraftProblem[] = []
  const names = new Set<string>()
  for (const env of draft.environments) {
    const message = displayName(env.name.trim()) ?? (names.has(env.name.trim().toLowerCase()) ? 'Another environment already uses this name.' : null)
    if (message) problems.push({ key: `env:${env.id}:name`, message })
    names.add(env.name.trim().toLowerCase())
  }
  const nodes = new Map(doc.nodes.map(n => [n.id, n]))
  for (const item of Object.values(draft.hosting)) {
    if (!runsContainer(nodes.get(item.nodeId), item.choice, containers)) continue
    const message = replicaProblem(item)
    if (message) problems.push({ key: `hosting:${item.nodeId}:replicas`, message })
  }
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
