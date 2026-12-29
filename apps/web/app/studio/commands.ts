// Editor commands. A command is a pure function from one document to the next, plus a label for
// the undo menu. The canvas and inspectors never change the document directly: they build a
// command and hand it to the DocumentStore, which records it for undo/redo.
import { createId } from '@cascade/model'
import type {
  CascadeDocument, Channel, Contract, Edge, Node, NodeKind, Operation,
} from '@cascade/model'
import { checkConnection, checkDraftConnection, edgeChannelId } from './connectionRules'
import {
  findEdge, findNode, isServiceLike, operationsOf, replaceEdge, replaceNode, replaceOperation, setPositions, slugify, toIdentifier,
  uniqueName, uniqueSlug,
} from './documentEdits'
import { createDraftEdge, createEdge, createNode, DEFAULT_NODE_NAME } from './nodeDefaults'
import { canonicalGroup } from './styles'

export interface Command {
  /** Shown in the undo/redo tooltips, e.g. "Add Service". */
  label: string
  /**
   * Commands with the same key that follow each other within the history's coalescing window
   * merge into one undo step, so typing or holding an arrow key undoes as a single change.
   */
  coalesceKey?: string
  apply: (doc: CascadeDocument) => CascadeDocument
}

/** Raised by a command whose input no longer matches the document; the store reports it and changes nothing. */
export class CommandError extends Error {}

export type IdSource = () => string

export function expectEntity<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new CommandError(`${what} no longer exists.`)
  return value
}

export function addNode(kind: NodeKind, position: { x: number, y: number }, newId: IdSource = createId, pageId?: string): { command: Command, nodeId: string } {
  const nodeId = newId()
  const channelId = newId()
  return {
    nodeId,
    command: {
      label: `Add ${DEFAULT_NODE_NAME[kind]}`,
      apply(doc) {
        const name = uniqueName(DEFAULT_NODE_NAME[kind], doc.nodes.map(n => n.name))
        const slug = uniqueSlug(slugify(name), doc.nodes.map(n => n.slug))
        const node = createNode(kind, { id: nodeId, name, slug, channelId })
        return setPositions({ ...doc, nodes: [...doc.nodes, node] }, [{ nodeId, ...position }], pageId)
      },
    },
  }
}

/** Renames a node. Its slug follows the name while the slug still matches the old name. */
export function renameNode(nodeId: string, name: string): Command {
  return {
    label: 'Rename component',
    coalesceKey: `rename:${nodeId}`,
    apply(doc) {
      const node = expectEntity(findNode(doc, nodeId), 'The component')
      const others = doc.nodes.filter(n => n.id !== nodeId)
      const followsName = node.slug === uniqueSlug(slugify(node.name), others.map(n => n.slug))
      const slug = followsName ? uniqueSlug(slugify(name), others.map(n => n.slug)) : node.slug
      return replaceNode(doc, nodeId, n => ({ ...n, name, slug }) as Node)
    },
  }
}

export function updateNode(nodeId: string, label: string, update: (node: Node) => Node, coalesceKey?: string): Command {
  return {
    label,
    coalesceKey: coalesceKey && `node:${nodeId}:${coalesceKey}`,
    apply: doc => replaceNode(doc, expectEntity(findNode(doc, nodeId), 'The component').id, update),
  }
}

export function updateEdge(edgeId: string, label: string, update: (edge: Edge) => Edge, coalesceKey?: string): Command {
  return {
    label,
    coalesceKey: coalesceKey && `edge:${edgeId}:${coalesceKey}`,
    apply: doc => replaceEdge(doc, expectEntity(findEdge(doc, edgeId), 'The connection').id, update),
  }
}

export function connect(sourceId: string, targetId: string, options: { channelId?: string, newId?: IdSource } = {}): { command: Command, edgeId: string } {
  const edgeId = (options.newId ?? createId)()
  return {
    edgeId,
    command: {
      label: 'Connect components',
      apply(doc) {
        const source = expectEntity(findNode(doc, sourceId), 'The source component')
        const target = expectEntity(findNode(doc, targetId), 'The target component')
        const check = checkConnection(source, target, doc.edges, options.channelId)
        if (!check.ok) throw new CommandError(check.reason)
        const edge = createEdge(check.kind, { id: edgeId, source, target, channelId: check.channelId })
        return { ...doc, edges: [...doc.edges, edge] }
      },
    },
  }
}

/**
 * Links two components without choosing what the link means. Any two different components may be
 * linked this way; the draft marks the plan as a draft.
 */
export function connectAsDraft(sourceId: string, targetId: string, options: { intent?: string, newId?: IdSource } = {}): { command: Command, edgeId: string } {
  const edgeId = (options.newId ?? createId)()
  return {
    edgeId,
    command: {
      label: 'Connect as draft',
      apply(doc) {
        const source = expectEntity(findNode(doc, sourceId), 'The source component')
        const target = expectEntity(findNode(doc, targetId), 'The target component')
        const check = checkDraftConnection(source, target)
        if (!check.ok) throw new CommandError(check.reason)
        return { ...doc, edges: [...doc.edges, createDraftEdge({ id: edgeId, source, target }, options.intent)] }
      },
    },
  }
}

export function reconnect(edgeId: string, sourceId: string, targetId: string): Command {
  return {
    label: 'Reconnect components',
    apply(doc) {
      const edge = expectEntity(findEdge(doc, edgeId), 'The connection')
      if (edge.source.nodeId === sourceId && edge.target.nodeId === targetId) return doc
      const source = expectEntity(findNode(doc, sourceId), 'The source component')
      const target = expectEntity(findNode(doc, targetId), 'The target component')
      if (edge.kind === 'draft') {
        const draftCheck = checkDraftConnection(source, target)
        if (!draftCheck.ok) throw new CommandError(draftCheck.reason)
        return replaceEdge(doc, edgeId, current => ({ ...current, source: { nodeId: sourceId }, target: { nodeId: targetId } }) as Edge)
      }
      if ((edge.kind === 'publish' && edge.target.nodeId !== targetId)
        || (edge.kind === 'consume' && edge.source.nodeId !== sourceId)) {
        throw new CommandError('This connection refers to a specific broker channel. Choose the channel explicitly by creating a new connection.')
      }
      const check = checkConnection(source, target, doc.edges.filter(item => item.id !== edgeId), edgeChannelId(edge))
      if (!check.ok) throw new CommandError(check.reason)
      if (check.kind !== edge.kind) throw new CommandError('These endpoints use a different connection type.')
      // Keep the connection identity, its settings and any channel reference. The store checks
      // operation references before committing the replacement.
      return replaceEdge(doc, edgeId, current => ({
        ...current,
        source: { ...current.source, nodeId: sourceId },
        target: { ...current.target, nodeId: targetId },
      }) as Edge)
    },
  }
}

export function renameGroup(groupId: string, name: string): Command {
  return {
    label: 'Rename group',
    coalesceKey: `group:${groupId}:name`,
    apply: doc => ({ ...doc, groups: doc.groups.map(g => (g.id === groupId ? canonicalGroup({ ...g, name }, g.style) : g)) }),
  }
}

export function updateDocumentInfo(info: { name?: string, description?: string }): Command {
  const field = Object.keys(info)[0] ?? 'info'
  return {
    label: 'Edit architecture details',
    coalesceKey: `document:${field}`,
    apply: doc => ({ ...doc, ...info }),
  }
}

export function updateOperation(nodeId: string, operationId: string, label: string, update: (operation: Operation) => Operation, coalesceKey?: string): Command {
  return {
    label,
    coalesceKey: coalesceKey && `operation:${nodeId}:${operationId}:${coalesceKey}`,
    apply(doc) {
      const node = expectEntity(findNode(doc, nodeId), 'The component')
      expectEntity(operationsOf(node).find(o => o.id === operationId), 'The operation')
      return replaceOperation(doc, nodeId, operationId, update)
    },
  }
}

export function updateChannel(brokerId: string, channelId: string, label: string, update: (channel: Channel) => Channel, coalesceKey?: string): Command {
  return updateNode(brokerId, label, (node) => {
    if (node.kind !== 'broker') return node
    return { ...node, spec: { ...node.spec, channels: node.spec.channels.map(c => (c.id === channelId ? update(c) : c)) as typeof node.spec.channels } }
  }, coalesceKey && `channel:${channelId}:${coalesceKey}`)
}

/**
 * Adds an operation on the consumer of `edgeId` that handles the channel's messages. Its contract
 * is the one publishers send on that channel, else the first message contract, else a new one
 * named after the channel.
 */
export function addMessageHandler(edgeId: string, newId: IdSource = createId): { command: Command, operationId: string } {
  const operationId = newId()
  const contractId = newId()
  return {
    operationId,
    command: { label: 'Add message handler', apply: doc => messageHandler(doc, edgeId, operationId, contractId) },
  }
}

export function messageHandler(doc: CascadeDocument, edgeId: string, operationId: string, newContractId: string = createId()): CascadeDocument {
  const edge = expectEntity(findEdge(doc, edgeId), 'The connection')
  if (edge.kind !== 'consume') throw new CommandError('Message handlers are triggered by consume connections.')
  const consumer = expectEntity(findNode(doc, edge.target.nodeId), 'The consumer')
  if (!isServiceLike(consumer)) throw new CommandError('Only services and workers handle messages.')
  const broker = findNode(doc, edge.source.nodeId)
  const channel = broker?.kind === 'broker' ? broker.spec.channels.find(c => c.id === edge.source.channelId) : undefined

  let next = doc
  let contract = publishedContract(doc, edge.source.nodeId, edge.source.channelId) ?? doc.contracts.find(c => c.kind === 'message')
  if (!contract) {
    const name = uniqueName(toIdentifier(channel?.name ?? 'message', 'Message'), doc.contracts.map(c => c.name), '')
    contract = { id: newContractId, name, kind: 'message', version: 1, fields: [] }
    next = { ...next, contracts: [...next.contracts, contract] }
  }
  const name = uniqueName(`Handle${contract.name}`, consumer.spec.operations.map(o => o.name), '')
  const operation: Operation = { id: operationId, name, trigger: { type: 'message', edgeId, contractId: contract.id }, steps: [] }
  return replaceNode(next, consumer.id, n => ({ ...n, spec: { ...consumer.spec, operations: [...consumer.spec.operations, operation] } }) as Node)
}

export function publishedContract(doc: CascadeDocument, brokerId: string, channelId: string): Contract | undefined {
  for (const node of doc.nodes) {
    for (const op of operationsOf(node)) {
      for (const step of op.steps) {
        if (step.type !== 'publish') continue
        const edge = findEdge(doc, step.edgeId)
        if (edge?.kind === 'publish' && edge.target.nodeId === brokerId && edge.target.channelId === channelId) {
          return doc.contracts.find(c => c.id === step.contractId)
        }
      }
    }
  }
  return undefined
}
