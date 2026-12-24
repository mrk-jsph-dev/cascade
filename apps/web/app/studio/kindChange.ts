import { createId } from '@cascade/model'
import type { CascadeDocument, Edge, Fault, Node, NodeKind } from '@cascade/model'
import { CommandError, withDefaultTraffic, type Command, type IdSource } from './commands'
import { drawnKindFor, isAllowedEdge } from './connectionRules'
import { patternApplies } from './designOptions'
import { pruneDangling } from './documentEdits'
import { KIND_DEFINITION, KIND_LABEL } from './kindCatalog'
import { createDraftEdge, createEdge, createNode } from './nodeDefaults'
import { canonicalNode } from './styles'

/** What changing a component's kind keeps, converts and clears, so the confirmation can say it. */
export interface KindChangeEffect {
  /** Connections kept as they are. */
  kept: number
  /** Connections re-made as the kind the new pair allows (for example http becomes uses). */
  converted: number
  /** Connections with no allowed kind for the new pair; they become drafts, keeping their words. */
  drafted: number
  /** Technology choices recorded for this component; they were for the old kind and are cleared. */
  technologies: number
  /** Patterns recorded for this component that do not apply to the new kind. */
  patterns: number
  /** Quality requirements, cleared only when the new kind has none. */
  requirements: number
  /** Simulation faults that no longer fit: on this component, or on its connections that stop being simulated. */
  faults: number
}

/** The words a connection carries: a draft's intent or a described connection's description. */
function wordsOf(edge: Edge): string | undefined {
  if (edge.kind === 'draft') return edge.spec.intent
  if (edge.kind === 'uses') return edge.spec.description
  return undefined
}

function stillValid(edge: Edge, nodes: ReadonlyMap<string, Node>): boolean {
  const source = nodes.get(edge.source.nodeId)!
  const target = nodes.get(edge.target.nodeId)!
  if (!isAllowedEdge(edge.kind, source.kind, target.kind)) return false
  // Channels and called operations belong to the old component; they do not carry over.
  if (edge.kind === 'publish') return target.kind === 'broker' && target.spec.channels.some(c => c.id === edge.target.channelId)
  if (edge.kind === 'consume') return source.kind === 'broker' && source.spec.channels.some(c => c.id === edge.source.channelId)
  return true
}

/**
 * The document with `nodeId` turned into `kind`, and what that did. Pure; the command wraps it.
 * Kind-specific settings (replicas, operations, channels, simulation parameters) start from the
 * new kind's defaults, as a newly added component's do.
 */
export function applyKindChange(doc: CascadeDocument, nodeId: string, kind: NodeKind, ids: { channelId: string, trafficId: string }): { doc: CascadeDocument, effect: KindChangeEffect } {
  const old = doc.nodes.find(n => n.id === nodeId)
  if (!old) throw new CommandError('That component no longer exists.')
  if (old.kind === kind) throw new CommandError(`It is already ${KIND_DEFINITION[kind].phrase}.`)
  // A fresh component of the new kind with the old identity and looks: id, name, slug, group,
  // color and label style. Kind-specific settings start from the new kind's defaults.
  const fresh = createNode(kind, { id: old.id, name: old.name, slug: old.slug, channelId: ids.channelId })
  const node = canonicalNode(fresh, { groupId: old.groupId ?? null, color: old.color ?? null, style: old.style ?? null })
  const nodes = new Map(doc.nodes.map(n => [n.id, n.id === nodeId ? node : n]))

  const effect: KindChangeEffect = { kept: 0, converted: 0, drafted: 0, technologies: 0, patterns: 0, requirements: 0, faults: 0 }
  const edges = doc.edges.map((edge): Edge => {
    if (edge.source.nodeId !== nodeId && edge.target.nodeId !== nodeId) return edge
    if (stillValid(edge, nodes)) {
      effect.kept++
      return edge
    }
    const source = nodes.get(edge.source.nodeId)!
    const target = nodes.get(edge.target.nodeId)!
    const words = wordsOf(edge)
    const allowed = drawnKindFor(source.kind, target.kind)
    if (allowed.ok) {
      const broker = allowed.kind === 'publish' ? target : allowed.kind === 'consume' ? source : undefined
      const channelId = broker?.kind === 'broker' ? broker.spec.channels[0]?.id : undefined
      if (broker === undefined || channelId !== undefined) {
        effect.converted++
        const next = createEdge(allowed.kind, { id: edge.id, source, target, channelId })
        return next.kind === 'uses' && words ? { ...next, spec: { description: words } } : next
      }
    }
    effect.drafted++
    return createDraftEdge({ id: edge.id, source, target }, words)
  })

  const mine = (scope: { level: string, targetId?: string }) => scope.level === 'component' && scope.targetId === nodeId
  const keepsRequirements = KIND_DEFINITION[kind].inspector.includes('requirements')
  const technologies = doc.design.technologies.filter(t => !mine(t.scope))
  const patterns = doc.design.patterns.filter(p => !mine(p.scope) || patternApplies(p.pattern, kind))
  const qualityRequirements = keepsRequirements ? doc.design.qualityRequirements : doc.design.qualityRequirements.filter(r => !mine(r.scope))
  effect.technologies = doc.design.technologies.length - technologies.length
  effect.patterns = doc.design.patterns.length - patterns.length
  effect.requirements = doc.design.qualityRequirements.length - qualityRequirements.length

  // Pruning removes what only the old kind could hold: traffic profiles of a former traffic source,
  // operations that named a removed connection, faults and deployment entries that no longer apply.
  // Faults are checked against their target's kind: a broker delay needs a broker, a database
  // slowdown a database, and a traffic source or a component Cascade does not simulate takes no
  // fault at all. A connection of this component that became a draft or a described "uses"
  // relationship is not simulated either.
  const unsimulated = new Set(edges.filter(e => (e.kind === 'draft' || e.kind === 'uses') && (e.source.nodeId === nodeId || e.target.nodeId === nodeId)).map(e => e.id))
  const nodeFaultFits = (type: Fault['type']): boolean => {
    if (!KIND_DEFINITION[kind].simulated || kind === 'trafficSource') return false
    if (type === 'brokerDelay') return kind === 'broker'
    if (type === 'dbSlowdown') return kind === 'database'
    return true
  }
  const scenarios = doc.simulation.scenarios.map((scenario) => {
    const faults = scenario.faults.filter((fault) => {
      const nodeRef = 'nodeId' in fault ? fault.nodeId : 'target' in fault ? fault.target.nodeId : undefined
      const edgeRef = 'edgeId' in fault ? fault.edgeId : 'target' in fault ? fault.target.edgeId : undefined
      if (nodeRef === nodeId) return nodeFaultFits(fault.type)
      return edgeRef === undefined || !unsimulated.has(edgeRef)
    })
    effect.faults += scenario.faults.length - faults.length
    return faults.length === scenario.faults.length ? scenario : { ...scenario, faults }
  })

  // Deployment entries and code overrides describe how the old kind is built and run.
  const implementation = {
    ...doc.implementation,
    overrides: doc.implementation.overrides.filter(o => o.nodeId !== nodeId),
    deployment: { ...doc.implementation.deployment, mapping: doc.implementation.deployment.mapping.filter(m => m.nodeId !== nodeId) },
  }
  let next = pruneDangling({
    ...doc,
    nodes: doc.nodes.map(n => (n.id === nodeId ? node : n)),
    edges,
    design: { ...doc.design, technologies, patterns, qualityRequirements },
    simulation: { ...doc.simulation, scenarios },
    implementation,
  })
  // A traffic source exists to generate load, so it starts with a profile, as a new one does.
  if (kind === 'trafficSource') next = withDefaultTraffic(next, nodeId, ids.trafficId)
  return { doc: next, effect }
}

/** Turns a component into another kind as one undoable step (see applyKindChange). */
export function changeNodeKind(nodeId: string, kind: NodeKind, newId: IdSource = createId): Command {
  const ids = { channelId: newId(), trafficId: newId() }
  return {
    label: `Change to ${KIND_LABEL[kind]}`,
    apply: doc => applyKindChange(doc, nodeId, kind, ids).doc,
  }
}

/** What changing `nodeId` to `kind` would keep, convert and clear, for the confirmation. */
export function previewKindChange(doc: CascadeDocument, nodeId: string, kind: NodeKind): KindChangeEffect {
  return applyKindChange(doc, nodeId, kind, { channelId: 'preview-channel', trafficId: 'preview-traffic' }).effect
}
