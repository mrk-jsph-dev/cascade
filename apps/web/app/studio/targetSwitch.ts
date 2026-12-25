// What choosing another cloud does to the delivery draft: hosting that belongs to the old one is
// replaced by the matching service of the new one, as a suggestion the user still has to confirm, and
// pipeline steps that only work with the old one are swapped or taken out. Everything about a cloud
// comes from the provider catalog.
import type { CascadeDocument, HostingResource, Node, PipelineStage, PipelineStep } from '@cascade/model'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import { languageOf } from './componentLanguage'
import { defaultIngress, hostableNodes, hostingOptions, takesIngress, type HostingOption } from './deliveryCommands'
import { DELEGATED, NO_HOSTING, PROPOSED, UNRESOLVED, type HostingDraft } from './deliveryDraft'

type Action = PipelineStep['action']

/** A step taken out of a stage because the new cloud cannot run it, kept to put back. */
export interface RemovedStep {
  stageId: string
  index: number
  step: PipelineStep
}

export interface HostingSwitch {
  hosting: Record<string, HostingDraft>
  /** Names of the components that got a suggestion. */
  suggested: string[]
  /** Names of the components the cloud has no service for. */
  unmatched: string[]
}

/** Technology choices recorded for the component itself. */
function recorded(node: Node, doc: CascadeDocument): string[] {
  return doc.design.technologies.flatMap(t => (t.scope.level === 'component' && t.scope.targetId === node.id && t.choice ? [t.choice] : []))
}

/**
 * The service to suggest: the one the Technology tab already names when this cloud offers it, else
 * the first that suits the component. "elsewhere" means the tab names another vendor's product, which
 * a change of cloud does not replace.
 */
function matchFor(node: Node, doc: CascadeDocument, target: DeploymentTargetEntry, catalog: CatalogBundle): HostingOption | 'elsewhere' | undefined {
  const choices = recorded(node, doc)
  const options = hostingOptions(node, target, languageOf(node, doc, catalog)).filter(o => !o.notFor?.some(id => choices.includes(id)))
  const named = options.find(o => choices.includes(o.mappingId))
  if (named) return named
  const services = catalog.dependencies.componentChoices.filter(g => g.capability !== 'language-framework').flatMap(g => g.options)
  if (services.some(o => choices.includes(o.id) && o.cloud === undefined)) return 'elsewhere'
  return options[0]
}

const count = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : undefined)

/** The match as a proposal, with the copies and ingress the component already had. */
function suggestion(node: Node, item: HostingDraft, match: HostingOption): HostingDraft {
  const min = item.choice === PROPOSED ? item.proposal?.scaling?.minReplicas : count(item.minReplicas)
  const max = item.choice === PROPOSED ? item.proposal?.scaling?.maxReplicas : count(item.maxReplicas)
  const ingress = (item.choice === PROPOSED ? item.proposal?.ingress : item.ingress) ?? defaultIngress(node) ?? 'internal'
  const proposal: HostingResource = { nodeId: node.id, mappingId: match.mappingId, decision: { status: 'proposed', source: 'recommendation' } }
  if (match.container) {
    if (min !== undefined && max !== undefined && max >= 1 && min <= max) proposal.scaling = { minReplicas: min, maxReplicas: max }
    if (takesIngress(node)) proposal.ingress = ingress
  }
  return { nodeId: node.id, choice: PROPOSED, proposal, minReplicas: min === undefined ? '' : String(min), maxReplicas: max === undefined ? '' : String(max), ingress }
}

// The dialog edits entries in place, so the hosting it goes back to must not share them.
function copyOf(hosting: Readonly<Record<string, HostingDraft>>): Record<string, HostingDraft> {
  return Object.fromEntries(Object.entries(hosting).map(([id, item]) => [id, { ...item }]))
}

/** The hosting draft for `target`. Entries left open or to the coding agent, and services the target already offers, stay. */
export function switchHosting(hosting: Readonly<Record<string, HostingDraft>>, doc: CascadeDocument, target: DeploymentTargetEntry, catalog: CatalogBundle): HostingSwitch {
  const result: HostingSwitch = { hosting: copyOf(hosting), suggested: [], unmatched: [] }
  for (const node of hostableNodes(doc)) {
    const item = hosting[node.id]
    if (!item || item.choice === UNRESOLVED || item.choice === DELEGATED) continue
    const mapping = item.choice === PROPOSED ? item.proposal?.mappingId : item.choice
    if (hostingOptions(node, target).some(o => o.mappingId === mapping)) continue
    const match = matchFor(node, doc, target, catalog)
    if (match && match !== 'elsewhere') {
      result.hosting[node.id] = suggestion(node, item, match)
      result.suggested.push(node.name)
      continue
    }
    if (!match || item.choice !== NO_HOSTING) result.unmatched.push(node.name)
    // The old cloud's service is not an answer here. A component that never had one stays as it is.
    if (item.choice !== NO_HOSTING) {
      const { proposal: _proposal, ...rest } = item
      result.hosting[node.id] = { ...rest, choice: UNRESOLVED }
    }
  }
  return result
}

/** Accepts every suggested service that names one. */
export function confirmSuggestions(hosting: Readonly<Record<string, HostingDraft>>): Record<string, HostingDraft> {
  return Object.fromEntries(Object.entries(hosting).map(([id, item]) => {
    const { proposal } = item
    if (item.choice !== PROPOSED || !proposal?.mappingId) return [id, item]
    return [id, {
      ...item,
      choice: proposal.mappingId,
      minReplicas: proposal.scaling ? String(proposal.scaling.minReplicas) : '',
      maxReplicas: proposal.scaling ? String(proposal.scaling.maxReplicas) : '',
      ingress: proposal.ingress ?? item.ingress,
    }]
  }))
}

const signInStep = (target: DeploymentTargetEntry) => target.deploySteps?.find(s => s.endsWith('-login')) as Action | undefined

/** The cloud the pipeline signs in to; undefined when no step does. */
export function signInCloud(stages: readonly PipelineStage[], targets: readonly DeploymentTargetEntry[]): string | undefined {
  const actions = new Set(stages.flatMap(s => s.steps.map(step => step.action)))
  return targets.find((t) => {
    const signIn = signInStep(t)
    return signIn !== undefined && actions.has(signIn)
  })?.id
}

/** Whether a step works with `target`: every step does unless only other clouds list it. */
export function stepFits(action: Action, target: DeploymentTargetEntry | undefined, targets: readonly DeploymentTargetEntry[]): boolean {
  return !target || (target.deploySteps?.includes(action) ?? false) || !targets.some(t => t.deploySteps?.includes(action))
}

/**
 * The stages for `target`: another cloud's sign-in step becomes this one's in place, its other steps
 * are taken out, and steps taken out earlier that work here again go back where they were.
 */
export function switchSteps(stages: readonly PipelineStage[], removed: readonly RemovedStep[], target: DeploymentTargetEntry, targets: readonly DeploymentTargetEntry[]): { stages: PipelineStage[], removed: RemovedStep[], swapped: boolean } {
  const signIns = new Set(targets.map(signInStep))
  const signIn = signInStep(target)
  const kept = removed.filter(r => !stepFits(r.step.action, target, targets))
  const back = removed.filter(r => stepFits(r.step.action, target, targets))
  let swapped = false
  const next = stages.map((stage) => {
    const steps: PipelineStep[] = []
    stage.steps.forEach((step, index) => {
      if (stepFits(step.action, target, targets)) steps.push(step)
      else if (signIn && signIns.has(step.action)) {
        steps.push({ ...step, action: signIn })
        swapped = true
      }
      else kept.push({ stageId: stage.id, index, step })
    })
    for (const r of back.filter(b => b.stageId === stage.id)) steps.splice(Math.min(r.index, steps.length), 0, r.step)
    return { ...stage, steps }
  })
  return { stages: next, removed: kept, swapped }
}

function list(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

/** What the switch did, in one or more sentences; undefined when it changed nothing. */
export function describeSwitch(target: DeploymentTargetEntry, change: { suggested: string[], unmatched: string[], signInSwapped: boolean, removedSteps: string[] }): string | undefined {
  const { suggested, unmatched, signInSwapped, removedSteps } = change
  const parts: string[] = []
  if (suggested.length > 0) parts.push(`Suggested ${target.label} services for ${suggested.length} ${suggested.length === 1 ? 'component' : 'components'}. Check them, then confirm.`)
  if (unmatched.length > 0) parts.push(`No ${target.label} match for ${list(unmatched)}.`)
  if (signInSwapped) parts.push(`Pipeline sign-in changed to ${target.label}.`)
  if (removedSteps.length > 0) parts.push(`Removed from the pipeline: ${list([...new Set(removedSteps)])}.`)
  return parts.length > 0 ? parts.join(' ') : undefined
}
