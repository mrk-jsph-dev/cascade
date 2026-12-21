// Which components may be connected, and by which kind of edge. The engine re-checks the same
// matrix (Cascade.Validation ConnectionRules) for documents edited outside the studio; the two
// copies are kept equal by tests/unit/studio/connectionRules.test.ts, which checks every pair.
import type { Edge, EdgeKind, Node, NodeKind } from '@cascade/model'
import { isDescribedKind, KIND_PHRASE } from './kindCatalog'

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * Edge kind for each allowed (source, target) pair. The pair determines the kind uniquely, so
 * drawing a connection never asks which protocol it uses.
 */
const MATRIX: Partial<Record<NodeKind, Partial<Record<NodeKind, EdgeKind>>>> = {
  trafficSource: { gateway: 'http', service: 'http' },
  gateway: { service: 'http' },
  service: { service: 'http', external: 'http', broker: 'publish', database: 'persistence', cache: 'cache' },
  worker: { service: 'http', external: 'http', broker: 'publish', database: 'persistence', cache: 'cache' },
  broker: { service: 'consume', worker: 'consume' },
}

/** Every edge kind, including draft connections whose meaning is not chosen yet. */
export type ConnectionKind = Edge['kind']

/** Pill label shown on edges of each kind. */
export const EDGE_KIND_LABEL: Record<ConnectionKind, string> = {
  http: 'HTTP',
  publish: 'Publish',
  consume: 'Consume',
  persistence: 'SQL',
  cache: 'Cache',
  draft: 'Draft',
  uses: 'Uses',
}

export type ConnectionCheck
  = | { ok: true, kind: EdgeKind, channelId?: string }
    | { ok: false, reason: string }

/** Edge kinds a connection can be drawn as: the matrix kinds plus "uses" for described components. */
export type DrawnKind = EdgeKind | 'uses'

export type DrawnConnectionCheck
  = | { ok: true, kind: DrawnKind, channelId?: string }
    | { ok: false, reason: string }

/**
 * The edge kind for a connection from `source` to `target`, or why none is allowed. A component
 * Cascade does not simulate relates to any other by "uses" only, in either direction.
 */
export function drawnKindFor(source: NodeKind, target: NodeKind): DrawnConnectionCheck {
  if (isDescribedKind(source) || isDescribedKind(target)) return { ok: true, kind: 'uses' }
  return edgeKindFor(source, target)
}

/** The edge kind for a connection from `source` to `target`, or why none is allowed. */
export function edgeKindFor(source: NodeKind, target: NodeKind): ConnectionCheck {
  const kind = MATRIX[source]?.[target]
  if (kind) return { ok: true, kind }
  if (!MATRIX[source]) return { ok: false, reason: `${capitalize(KIND_PHRASE[source])} has no outgoing connections.` }
  return { ok: false, reason: `${capitalize(KIND_PHRASE[source])} cannot connect to ${KIND_PHRASE[target]}.` }
}

/**
 * Whether `kind` is allowed between the two node kinds (the engine's form of the matrix). A draft
 * has no meaning yet, so it may link any two components.
 */
export function isAllowedEdge(kind: ConnectionKind, source: NodeKind, target: NodeKind): boolean {
  if (kind === 'uses') return isDescribedKind(source) || isDescribedKind(target)
  return kind === 'draft' || MATRIX[source]?.[target] === kind
}

/**
 * Checks a draft connection between two existing nodes. Only self connections are refused:
 * several drafts between the same pair can describe different intents.
 */
export function checkDraftConnection(source: Node, target: Node): { ok: true } | { ok: false, reason: string } {
  return source.id === target.id ? { ok: false, reason: 'A component cannot connect to itself.' } : { ok: true }
}

export function canBeSource(kind: NodeKind): boolean {
  return isDescribedKind(kind) || MATRIX[kind] !== undefined
}

export function canBeTarget(kind: NodeKind): boolean {
  return isDescribedKind(kind) || Object.values(MATRIX).some(targets => targets[kind] !== undefined)
}

/**
 * Checks a connection the user is drawing between two existing nodes: the matrix, self
 * connections, and duplicates. Publish and consume connections attach to a broker channel: the
 * requested one, or else the first channel this pair is not yet connected through, so a broker
 * with several channels can be connected to the same component once per channel.
 */
export function checkConnection(source: Node, target: Node, edges: readonly Edge[], channelId?: string): DrawnConnectionCheck {
  if (source.id === target.id) return { ok: false, reason: 'A component cannot connect to itself.' }
  const check = drawnKindFor(source.kind, target.kind)
  if (!check.ok) return check
  const existing = edges.filter(edge => edge.kind === check.kind && edge.source.nodeId === source.id && edge.target.nodeId === target.id)
  const broker = source.kind === 'broker' ? source : target.kind === 'broker' ? target : undefined
  if (broker?.kind !== 'broker') {
    return existing.length > 0 ? { ok: false, reason: `${source.name} is already connected to ${target.name}.` } : check
  }
  const used = new Set(existing.map(edgeChannelId))
  const channel = channelId === undefined
    ? broker.spec.channels.find(c => !used.has(c.id))
    : broker.spec.channels.find(c => c.id === channelId && !used.has(c.id))
  if (!channel) {
    return { ok: false, reason: channelId === undefined
      ? `${source.name} is already connected to ${target.name} through every channel.`
      : `${source.name} is already connected to ${target.name} through that channel.` }
  }
  return { ...check, channelId: channel.id }
}

/** The broker channel at either end of a publish or consume edge. */
export function edgeChannelId(edge: Edge): string | undefined {
  if (edge.kind === 'publish') return edge.target.channelId
  if (edge.kind === 'consume') return edge.source.channelId
  return undefined
}
