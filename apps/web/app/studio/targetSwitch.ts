// What choosing a cloud does to the design: services that belong to another one are replaced by the
// matching service of the new one, as a suggestion the user still has to confirm, and pipeline steps
// that only work with the old one are swapped or taken out. Everything about a cloud comes from the
// provider catalog.
import type { CascadeDocument, CloudService, Delivery, PipelineStage, PipelineStep } from '@cascade/model'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import { serviceCloud, serviceName } from './cloudServices'
import { stepLabel } from './deliveryLabels'
import { defaultIngress, hostingOptions, matchFor, takesIngress, type HostingOption } from './hosting'

type Action = PipelineStep['action']

export interface CloudSwitch {
  doc: CascadeDocument
  /** Names of the services that got a suggestion from the new cloud. */
  suggested: string[]
  /** Names of the services left open because the new cloud has no match for what they run. */
  unmatched: string[]
  /** Names of the services that stay although they belong to another cloud: they run nothing to match. */
  kept: string[]
  signInSwapped: boolean
  /** Labels of the pipeline steps taken out. */
  removedSteps: string[]
}

/** A service with its choice taken back, keeping what does not depend on it. */
function reopened(service: CloudService): CloudService {
  const { mappingId: _mapping, customService: _custom, scaling: _scaling, ingress: _ingress, environments, ...rest } = service
  return { ...rest, decision: { status: 'unresolved' }, environments: environments.map(({ scaling: _copies, ...item }) => item) }
}

/**
 * The service with `option` as an unconfirmed suggestion. Container services keep the copies and
 * access the service had, or start with the access its first component needs.
 */
export function withSuggestion(service: CloudService, option: HostingOption, doc: CascadeDocument): CloudService {
  const web = doc.nodes.find(n => service.nodeIds.includes(n.id) && takesIngress(n))
  const ingress = service.ingress ?? (web && defaultIngress(web))
  return canonicalService({
    ...reopened(service),
    mappingId: option.mappingId,
    decision: { status: 'proposed', source: 'recommendation' },
    ...(option.container && service.scaling ? { scaling: service.scaling } : {}),
    ...(option.container && ingress ? { ingress } : {}),
    ...(option.container ? { environments: service.environments } : {}),
  })
}

/** The service with its properties in the schema's order, so serialized documents stay canonical. */
export function canonicalService(service: CloudService): CloudService {
  const { id, name, mappingId, customService, decision, nodeIds, scaling, ingress, notes, groupId, environments } = service
  return {
    id,
    ...(name === undefined ? {} : { name }),
    ...(mappingId === undefined ? {} : { mappingId }),
    ...(customService === undefined ? {} : { customService }),
    decision,
    nodeIds,
    ...(scaling === undefined ? {} : { scaling }),
    ...(ingress === undefined ? {} : { ingress }),
    ...(notes === undefined ? {} : { notes }),
    ...(groupId === undefined ? {} : { groupId }),
    environments,
  }
}

const signInStep = (target: DeploymentTargetEntry) => target.deploySteps?.find(s => s.endsWith('-login')) as Action | undefined

/** Whether a step works with `target`: every step does unless only other clouds list it. */
export function stepFits(action: Action, target: DeploymentTargetEntry | undefined, targets: readonly DeploymentTargetEntry[]): boolean {
  return !target || (target.deploySteps?.includes(action) ?? false) || !targets.some(t => t.deploySteps?.includes(action))
}

/** The stages for `target`: another cloud's sign-in step becomes this one's in place, and its other steps are taken out. */
export function switchSteps(stages: readonly PipelineStage[], target: DeploymentTargetEntry, targets: readonly DeploymentTargetEntry[]): { stages: PipelineStage[], removed: PipelineStep[], swapped: boolean } {
  const signIns = new Set(targets.map(signInStep))
  const signIn = signInStep(target)
  const removed: PipelineStep[] = []
  let swapped = false
  const next = stages.map(stage => ({
    ...stage,
    steps: stage.steps.flatMap((step) => {
      if (stepFits(step.action, target, targets)) return [step]
      if (signIn && signIns.has(step.action)) {
        swapped = true
        return [{ ...step, action: signIn }]
      }
      removed.push(step)
      return []
    }),
  }))
  return { stages: next, removed, swapped }
}

/** The design with `target` as its confirmed cloud. */
export function switchCloud(doc: CascadeDocument, target: DeploymentTargetEntry, catalog: CatalogBundle): CloudSwitch {
  const { delivery } = doc.design
  const suggested: string[] = []
  const unmatched: string[] = []
  const kept: string[] = []
  const services = delivery.services.map((service) => {
    if (service.mappingId === undefined) return service
    const nodes = doc.nodes.filter(n => service.nodeIds.includes(n.id))
    if (target.services?.some(s => s.id === service.mappingId) || target.mappings.some(m => m.mappingId === service.mappingId)) return service
    const name = serviceName(doc, service, catalog)
    if (nodes.length === 0) {
      if (serviceCloud(catalog, service.mappingId)) kept.push(name)
      return service
    }
    const match = matchFor(nodes[0]!, doc, target, catalog)
    if (match && nodes.every(n => hostingOptions(n, target).some(o => o.mappingId === match.mappingId))) {
      suggested.push(name)
      return withSuggestion(service, match, doc)
    }
    unmatched.push(name)
    return reopened(service)
  })
  const steps = switchSteps(delivery.pipeline.stages, target, catalog.providers.targets)
  const next: Delivery = {
    target: target.id as NonNullable<Delivery['target']>,
    targetDecision: { status: 'confirmed', source: 'user' },
    environments: delivery.environments,
    services,
    connections: delivery.connections,
    pipeline: { ...delivery.pipeline, stages: steps.stages },
  }
  return {
    doc: { ...doc, design: { ...doc.design, delivery: next } },
    suggested, unmatched, kept,
    signInSwapped: steps.swapped,
    removedSteps: steps.removed.map(step => stepLabel(step, catalog)),
  }
}

function list(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

/** What the switch did, in one or more sentences; undefined when it changed nothing else. */
export function describeSwitch(target: DeploymentTargetEntry, change: Omit<CloudSwitch, 'doc'>): string | undefined {
  const { suggested, unmatched, kept, signInSwapped, removedSteps } = change
  const parts: string[] = []
  if (suggested.length > 0) parts.push(`Suggested ${target.label} matches for ${suggested.length} ${suggested.length === 1 ? 'service' : 'services'}. Check them, then confirm.`)
  if (unmatched.length > 0) parts.push(`No ${target.label} match for ${list(unmatched)}.`)
  if (kept.length > 0) parts.push(`Kept from another cloud: ${list(kept)}.`)
  if (signInSwapped) parts.push(`Pipeline sign-in changed to ${target.label}.`)
  if (removedSteps.length > 0) parts.push(`Removed from the pipeline: ${list([...new Set(removedSteps)])}.`)
  return parts.length > 0 ? parts.join(' ') : undefined
}
