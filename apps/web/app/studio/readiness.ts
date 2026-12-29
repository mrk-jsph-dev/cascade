// Design readiness: how far a design is from being a planning input, and which decisions are
// still open. Derived from the document and the latest validation report; nothing is stored.
import { ARCHITECTURE_STYLES, type CascadeDocument, type CloudService, type Decision, type Delivery, type Page } from '@cascade/model'
import type { ValidationIssue } from '~/engine/protocol'
import { blocksPlan } from '~/validation/issueRules'
import { designAreas, type DesignArea } from './designArea'
import { CAPABILITY_LABEL, PATTERN_LABEL, QUALITY_ATTRIBUTE_LABEL, scopeName, scopeTarget } from './designLabels'

/**
 * contradiction: the model has blocking errors. conceptual-draft: nothing drawn yet, or some
 * connections have no chosen meaning. configured: every connection has a kind, but decisions are
 * open. planning-ready: nothing is open; delegated decisions do not count as open, because the
 * coding agent settles them while planning.
 */
export type ReadinessLevel = 'contradiction' | 'conceptual-draft' | 'configured' | 'planning-ready'

export interface OpenItem {
  /** Stable key for lists. */
  key: string
  label: string
  /** What is open, in a word or two, for a mark on the item it is about. */
  topic?: string
  /** unresolved: nothing chosen. unconfirmed: a value exists that the user has not confirmed. */
  state: 'unresolved' | 'unconfirmed' | 'draft'
  /** What selecting the item should focus, when it is a canvas element. */
  target?: { nodeId?: string, edgeId?: string, serviceId?: string, stageId?: string, annotationId?: string }
}

export interface Readiness {
  level: ReadinessLevel
  open: OpenItem[]
  delegated: number
  contradictions: number
}

export const READINESS_LABEL: Record<ReadinessLevel, string> = {
  'contradiction': 'Blocking contradiction',
  'conceptual-draft': 'Conceptual draft',
  'configured': 'Configured, decisions open',
  'planning-ready': 'Planning-ready',
}

const SOURCE_PHRASE: Record<NonNullable<Decision['source']>, string> = {
  user: 'chosen by you',
  inherited: 'carried over, not confirmed',
  default: 'filled in by Cascade, not confirmed',
  recommendation: 'recommended, not confirmed',
}

/** Plain-language provenance of a decision, as shown next to its value. */
export function describeDecision(decision: Decision): string {
  switch (decision.status) {
    case 'confirmed': return decision.source === 'recommendation' ? 'Recommendation accepted by you' : 'Chosen by you'
    case 'proposed': return decision.source ? capitalize(SOURCE_PHRASE[decision.source]) : 'Not confirmed'
    case 'unresolved': return 'Not chosen yet'
    case 'delegated': return 'Left to the coding agent'
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function openState(decision: Decision): OpenItem['state'] | null {
  if (decision.status === 'unresolved') return 'unresolved'
  if (decision.status === 'proposed') return 'unconfirmed'
  return null
}

/**
 * Whether the user has started a delivery design. Until then its decisions are not open items, so a
 * design without deployment or pipeline intent keeps the readiness it had before.
 */
export function deliveryInUse(delivery: Delivery): boolean {
  return delivery.environments.length > 0 || delivery.services.length > 0 || delivery.pipeline.stages.length > 0
    || delivery.targetDecision.status !== 'unresolved' || delivery.pipeline.platformDecision.status !== 'unresolved'
}

/** The service by its own name, its components or the user's words; the catalog's labels are not loaded here. */
function serviceTitle(service: CloudService, names: ReadonlyMap<string, string>): string {
  return service.name ?? (service.nodeIds.map(id => names.get(id) ?? id).join(', ') || service.customService || service.mappingId || 'not chosen')
}

/** A page counts for the designs it shows, and one that shows none counts for each of them. */
function countsFor({ layout: { nodes, services = [], stages = [] } }: Page, area: DesignArea): boolean {
  const shown = { architecture: nodes.length, cloud: services.length, pipeline: stages.length }
  return shown[area] > 0 || nodes.length + services.length + stages.length === 0
}

/**
 * How ready one design of `doc` is, or the whole project without `area`. Decisions and errors of the
 * other designs do not count.
 */
export function assessReadiness(doc: CascadeDocument, issues: readonly ValidationIssue[], area?: DesignArea): Readiness {
  const open: OpenItem[] = []
  const names = new Map(doc.nodes.map(node => [node.id, node.name]))
  let delegated = 0
  const visit = (decision: Decision, item: Omit<OpenItem, 'state'>): void => {
    if (decision.status === 'delegated') delegated++
    const state = openState(decision)
    if (state) open.push({ ...item, state })
  }

  const areas = area ? [area] : designAreas(doc)
  let drafts = 0
  if (areas.includes('architecture')) {
    const styleLabel = doc.style === null ? 'Architecture style' : `Architecture style: ${ARCHITECTURE_STYLES.find(s => s.value === doc.style)?.label ?? doc.style}`
    visit(doc.design.system.styleDecision, { key: 'style', label: styleLabel })

    for (const edge of doc.edges) {
      if (edge.kind !== 'draft') continue
      drafts++
      const ends = `${names.get(edge.source.nodeId) ?? edge.source.nodeId} → ${names.get(edge.target.nodeId) ?? edge.target.nodeId}`
      open.push({ key: `edge:${edge.id}`, label: `Draft connection ${ends}`, state: 'draft', target: { edgeId: edge.id } })
    }

    for (const app of doc.design.applications) {
      const nodeId = app.nodeIds.length === 1 ? app.nodeIds[0] : undefined
      visit(app.organizationDecision, { key: `app:${app.id}`, label: `Code organization of ${app.name}`, topic: 'Code organization', ...(nodeId ? { target: { nodeId } } : {}) })
    }
    const scoped = (scope: Parameters<typeof scopeTarget>[0]) => {
      const target = scopeTarget(scope)
      return { where: scopeName(doc, scope), ...(target ? { target } : {}) }
    }
    for (const item of doc.design.technologies) {
      const { where, ...target } = scoped(item.scope)
      visit(item.decision, { key: `technology:${item.id}`, label: `${CAPABILITY_LABEL[item.capability]} · ${where}`, topic: CAPABILITY_LABEL[item.capability], ...target })
    }
    for (const item of doc.design.patterns) {
      const { where, ...target } = scoped(item.scope)
      visit(item.decision, { key: `pattern:${item.id}`, label: `${PATTERN_LABEL[item.pattern]} · ${where}`, topic: PATTERN_LABEL[item.pattern], ...target })
    }
    for (const item of doc.design.qualityRequirements) {
      const { where, ...target } = scoped(item.scope)
      visit(item.decision, { key: `quality:${item.id}`, label: `${QUALITY_ATTRIBUTE_LABEL[item.attribute]}: ${item.requirement.replace(/\.$/, '')} · ${where}`, topic: QUALITY_ATTRIBUTE_LABEL[item.attribute], ...target })
    }
  }

  const { delivery } = doc.design
  const whole = area === undefined && deliveryInUse(delivery)
  if (whole || area === 'cloud') {
    // A pipeline on its own has no cloud to decide on.
    if (areas.includes('cloud') || areas.includes('architecture')) visit(delivery.targetDecision, { key: 'delivery:target', label: area === 'cloud' ? 'Cloud' : 'Deployment target' })
    for (const service of delivery.services) {
      const [nodeId, ...others] = service.nodeIds
      const onlyNode = nodeId !== undefined && others.length === 0 ? nodeId : undefined
      const placed = doc.pages.some(p => p.layout.services?.some(s => s.serviceId === service.id))
      const target = onlyNode === undefined || area === 'cloud' || placed ? { serviceId: service.id } : { nodeId: onlyNode }
      visit(service.decision, onlyNode === undefined
        ? { key: `hosting:${service.id}`, label: `Cloud service · ${serviceTitle(service, names)}`, target }
        : { key: `hosting:${service.id}`, label: area === 'cloud' ? `Service · ${serviceTitle(service, names)}` : `Hosting · ${names.get(onlyNode) ?? onlyNode}`, topic: 'Hosting', target })
    }
  }
  // Likewise, a cloud on its own has no pipeline to decide on.
  if ((whole && (areas.includes('pipeline') || areas.includes('architecture'))) || area === 'pipeline') {
    visit(delivery.pipeline.platformDecision, { key: 'delivery:pipeline', label: 'Pipeline platform' })
  }

  // Boxes the user drew and chose to list without a type belong to no design. They count with the
  // pages the plan is made from.
  for (const page of doc.pages) {
    if (area && !countsFor(page, area)) continue
    for (const { id, shape, text, includeInPlan } of page.annotations) {
      if (includeInPlan !== true || shape === 'note' || shape === 'text' || shape === 'arrow' || shape === 'draw') continue
      open.push({ key: `shape:${page.id}:${id}`, label: `Box without a type: ${text.trim().split('\n')[0] || 'no text'}`, state: 'unresolved', target: { annotationId: id } })
    }
  }

  const contradictions = issues.filter(issue => blocksPlan(issue) && (!area || issue.area === area)).length
  const started = {
    architecture: doc.nodes.length > 0,
    cloud: delivery.services.length > 0,
    pipeline: delivery.pipeline.stages.length > 0,
  }
  const begun = area ? started[area] : Object.values(started).some(Boolean)
  const level: ReadinessLevel = contradictions > 0
    ? 'contradiction'
    : !begun || drafts > 0
        ? 'conceptual-draft'
        : open.length > 0 ? 'configured' : 'planning-ready'
  return { level, open, delegated, contradictions }
}
