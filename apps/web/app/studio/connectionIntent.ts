// What a new connection drawn from one component to another becomes. The drag direction is the
// user's first guess at the source, but the connection matrix is directional, so a drag that only
// works the other way round is flipped, and a pair with no allowed kind becomes a draft whose
// meaning is chosen later. Moving an existing connection's endpoint never goes through here: a
// reconnect keeps its kind and is refused rather than flipped or turned into a draft.
import type { CascadeDocument, Edge, Node } from '@cascade/model'
import type { InjectionKey, ShallowRef } from 'vue'
import { checkConnection, drawnKindFor, EDGE_KIND_LABEL, type DrawnKind } from './connectionRules'
import { findNode } from './documentEdits'

export type NewConnectionOutcome
  = | { action: 'connect', sourceId: string, targetId: string, kind: DrawnKind, flipped: boolean }
    | { action: 'draft', sourceId: string, targetId: string }
    | { action: 'selectDraft', edgeId: string }
    | { action: 'refuse', reason: string }
    | { action: 'none' }

/** Message for a draft created from a drop on a component with no allowed connection kind. */
export const DRAFT_CREATED_MESSAGE = 'Connected as a draft: its meaning is not chosen yet, so the plan will be marked as a draft.'

const label = (edge: Edge) => EDGE_KIND_LABEL[edge.kind]

/** Names an existing connection, for example "Orders API → Orders DB (SQL)". */
export function describeEdge(doc: CascadeDocument, edge: Edge): string {
  const source = findNode(doc, edge.source.nodeId)?.name ?? 'Unknown component'
  const target = findNode(doc, edge.target.nodeId)?.name ?? 'Unknown component'
  return `${source} → ${target} (${label(edge)})`
}

function refusal(doc: CascadeDocument, source: Node, target: Node, kind: DrawnKind, fallback: string): NewConnectionOutcome {
  // With a kind in hand, the matrix refuses only a duplicate or a broker without a free channel.
  // A plain duplicate is named; the broker's reason already says which channels are taken.
  const existing = doc.edges.find(edge => edge.kind === kind && edge.source.nodeId === source.id && edge.target.nodeId === target.id)
  const broker = source.kind === 'broker' || target.kind === 'broker'
  return { action: 'refuse', reason: existing && !broker ? `Already connected: ${describeEdge(doc, existing)}.` : fallback }
}

/**
 * Resolves a connection drawn from `sourceId` to `targetId`:
 * - the matrix allows source → target: connect it;
 * - it allows only target → source: connect that way round (`flipped`);
 * - the allowed direction already exists, or a broker has no free channel: refuse with the reason;
 * - no kind exists in either direction: select an existing draft between the two, or create one.
 * A missing component or a connection to itself does nothing.
 */
export function resolveNewConnection(doc: CascadeDocument, sourceId: string, targetId: string): NewConnectionOutcome {
  if (sourceId === targetId) return { action: 'none' }
  const source = findNode(doc, sourceId)
  const target = findNode(doc, targetId)
  if (!source || !target) return { action: 'none' }

  const forward = checkConnection(source, target, doc.edges)
  if (forward.ok) return { action: 'connect', sourceId, targetId, kind: forward.kind, flipped: false }
  const forwardKind = drawnKindFor(source.kind, target.kind)
  if (forwardKind.ok) return refusal(doc, source, target, forwardKind.kind, forward.reason)

  const reverseKind = drawnKindFor(target.kind, source.kind)
  if (reverseKind.ok) {
    const reverse = checkConnection(target, source, doc.edges)
    if (reverse.ok) return { action: 'connect', sourceId: targetId, targetId: sourceId, kind: reverse.kind, flipped: true }
    return refusal(doc, target, source, reverseKind.kind, reverse.reason)
  }

  const draft = doc.edges.find(edge => edge.kind === 'draft'
    && ((edge.source.nodeId === sourceId && edge.target.nodeId === targetId)
      || (edge.source.nodeId === targetId && edge.target.nodeId === sourceId)))
  return draft ? { action: 'selectDraft', edgeId: draft.id } : { action: 'draft', sourceId, targetId }
}

/** The message announced after a connection is made from `outcome`. */
export function connectedMessage(doc: CascadeDocument, outcome: Extract<NewConnectionOutcome, { action: 'connect' }>): string {
  if (!outcome.flipped) return 'Connected.'
  const source = findNode(doc, outcome.sourceId)?.name ?? 'Unknown component'
  const target = findNode(doc, outcome.targetId)?.name ?? 'Unknown component'
  return `Connected ${source} → ${target} (${EDGE_KIND_LABEL[outcome.kind]}), in the allowed direction.`
}

/** How each other component would respond to a connection drawn from `sourceId`. */
export type ConnectPreview = ReadonlyMap<string, 'connect' | 'blocked'>

/**
 * Marks every other component as a typed connection target ('connect', in either direction) or
 * not ('blocked': refused, or only a draft). Computed once when a connection starts, so pointer
 * movement never re-evaluates the matrix.
 */
export function connectPreview(doc: CascadeDocument, sourceId: string): ConnectPreview {
  const preview = new Map<string, 'connect' | 'blocked'>()
  for (const node of doc.nodes) {
    if (node.id === sourceId) continue
    preview.set(node.id, resolveNewConnection(doc, sourceId, node.id).action === 'connect' ? 'connect' : 'blocked')
  }
  return preview
}

/** What the canvas shares with its component cards while a connection is being made. */
export interface ConnectState {
  /** Set while a connection is dragged, or once Connect mode has a source. */
  preview: ShallowRef<ConnectPreview | null>
  /** The source chosen in Connect mode. */
  sourceId: ShallowRef<string | null>
}

export const CONNECT_STATE: InjectionKey<ConnectState> = Symbol('connect-state')
