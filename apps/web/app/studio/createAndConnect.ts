// Create and connect: a connection drawn from a component and released on empty canvas opens the
// component search there, and the chosen kind is placed at that point and connected to the source
// in one step. The connection follows the same rules as a drop on an existing component: the drawn
// direction when the matrix allows it, the other direction when only that is allowed, otherwise a
// draft.
import { createId, MAX_EDGES, MAX_NODES, type CascadeDocument, type NodeKind } from '@cascade/model'
import { addNode, CommandError, connect, connectAsDraft, type Command, type IdSource } from './commands'
import { resolveNewConnection } from './connectionIntent'
import { EDGE_KIND_LABEL } from './connectionRules'
import { DEFAULT_NODE_NAME } from './nodeDefaults'

/** What choosing a kind would do, shown on its search result before the choice. */
export type CreateOutcome
  = | { action: 'connect' | 'flip', label: string }
    | { action: 'draft', label: string }
    | { action: 'refuse', label: string }

/** The refusal when the document is full; checked before anything is created. */
function limitReason(doc: CascadeDocument): string | undefined {
  if (doc.nodes.length >= MAX_NODES) return `A design can have at most ${MAX_NODES} components.`
  if (doc.edges.length >= MAX_EDGES) return `A design can have at most ${MAX_EDGES} connections.`
  return undefined
}

/**
 * The outcome of creating a `kind` component and connecting it to `sourceId`, computed by applying
 * the add to the document and asking the same resolver a drop on a component uses, so the label
 * cannot disagree with what the command does.
 */
export function createOutcome(doc: CascadeDocument, sourceId: string, kind: NodeKind): CreateOutcome {
  const full = limitReason(doc)
  if (full) return { action: 'refuse', label: full }
  const { command, nodeId } = addNode(kind, { x: 0, y: 0 })
  const outcome = resolveNewConnection(command.apply(doc), sourceId, nodeId)
  if (outcome.action === 'connect') {
    const kindLabel = EDGE_KIND_LABEL[outcome.kind]
    return outcome.flipped
      ? { action: 'flip', label: `Connects in the other direction (${kindLabel})` }
      : { action: 'connect', label: `Connects as ${kindLabel}` }
  }
  if (outcome.action === 'draft') return { action: 'draft', label: 'Draft: meaning not chosen' }
  return { action: 'refuse', label: outcome.action === 'refuse' ? outcome.reason : 'These components cannot be connected.' }
}

/**
 * Adds a `kind` component at `position` and connects it to `sourceId`, as one command and so one
 * undo step. Every id is allocated here, before `apply`, so redo recreates the same component and
 * connection.
 */
export function addAndConnect(kind: NodeKind, position: { x: number, y: number }, sourceId: string, newId: IdSource = createId, pageId?: string): { command: Command, nodeId: string } {
  const { command: add, nodeId } = addNode(kind, position, newId, pageId)
  const edgeId = newId()
  const sameEdgeId = () => edgeId
  return {
    nodeId,
    command: {
      label: `Add and connect ${DEFAULT_NODE_NAME[kind]}`,
      apply(doc) {
        const full = limitReason(doc)
        if (full) throw new CommandError(full)
        const next = add.apply(doc)
        const outcome = resolveNewConnection(next, sourceId, nodeId)
        if (outcome.action === 'connect') return connect(outcome.sourceId, outcome.targetId, { newId: sameEdgeId }).command.apply(next)
        if (outcome.action === 'draft') return connectAsDraft(outcome.sourceId, outcome.targetId, { newId: sameEdgeId }).command.apply(next)
        throw new CommandError(outcome.action === 'refuse' ? outcome.reason : 'These components cannot be connected.')
      },
    },
  }
}
