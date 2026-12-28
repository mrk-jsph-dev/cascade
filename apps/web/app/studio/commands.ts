// Editor commands. A command is a pure function from one document to the next, plus a label for
// the undo menu. The canvas and inspectors never change the document directly: they build a
// command and hand it to the DocumentStore, which records it for undo/redo.
import { createId } from '@cascade/model'
import type {
  ArchitectureStyle, CascadeDocument, Channel, ColorToken, Contract, Decision, Edge, HttpTrigger, LabelStyle, Node, NodeKind, Operation, OperationStep, Scenario, ShapeStyle,
} from '@cascade/model'
import { checkConnection, checkDraftConnection, edgeChannelId } from './connectionRules'
import {
  findEdge, findNode, isServiceLike, layoutOf, pageOf, NODE_HEIGHT, NODE_WIDTH, operationsOf, pruneDangling, replaceEdge, replaceNode,
  replaceOperation, setPositions, slugify, toIdentifier, uniqueName, uniqueSlug, withGroupId,
} from './documentEdits'
import { createDraftEdge, createEdge, createNode, DEFAULT_NODE_NAME, defaultChannel } from './nodeDefaults'
import { canonicalGroup, canonicalNode, mergeLabelStyle, mergeShapeStyle } from './styles'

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

/** Default traffic for a new traffic source: steady, and light enough for any sized architecture. */
export const DEFAULT_TRAFFIC_RPS = 100

function expectEntity<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new CommandError(`${what} no longer exists.`)
  return value
}

export function addNode(kind: NodeKind, position: { x: number, y: number }, newId: IdSource = createId, pageId?: string): { command: Command, nodeId: string } {
  const nodeId = newId()
  const channelId = newId()
  const trafficId = newId()
  return {
    nodeId,
    command: {
      label: `Add ${DEFAULT_NODE_NAME[kind]}`,
      apply(doc) {
        const name = uniqueName(DEFAULT_NODE_NAME[kind], doc.nodes.map(n => n.name))
        const slug = uniqueSlug(slugify(name), doc.nodes.map(n => n.slug))
        const node = createNode(kind, { id: nodeId, name, slug, channelId })
        let next = setPositions({ ...doc, nodes: [...doc.nodes, node] }, [{ nodeId, ...position }], pageId)
        if (kind === 'trafficSource') next = withDefaultTraffic(next, nodeId, trafficId)
        return next
      },
    },
  }
}

// A traffic source exists to generate load, so it starts with a profile in the active scenario.
export function withDefaultTraffic(doc: CascadeDocument, sourceNodeId: string, trafficId: string): CascadeDocument {
  const activeId = doc.simulation.activeScenarioId
  const scenarios = doc.simulation.scenarios.map(scenario => scenario.id === activeId && scenario.traffic.length < 16
    ? { ...scenario, traffic: [...scenario.traffic, { id: trafficId, sourceNodeId, pattern: { type: 'constant' as const, rps: DEFAULT_TRAFFIC_RPS } }] }
    : scenario)
  return { ...doc, simulation: { ...doc.simulation, scenarios } }
}

export function moveNodes(positions: ReadonlyArray<{ nodeId: string, x: number, y: number }>, pageId?: string): Command {
  return {
    label: positions.length === 1 ? 'Move component' : `Move ${positions.length} components`,
    apply: doc => setPositions(doc, positions, pageId),
  }
}

interface Box { x: number, y: number, width: number, height: number }

/**
 * The cards whose group changes when they are dropped at new positions, with their new group: a card
 * whose centre lands inside another group's frame joins it, and one whose centre leaves its own
 * group's frame leaves the group. `frames` are the page's as they were before the move.
 */
export function groupsAfterDrag(frames: ReadonlyArray<Box & { groupId: string }>, cards: ReadonlyArray<{ id: string, groupId?: string, x: number, y: number }>): Map<string, string | undefined> {
  const membership = new Map<string, string | undefined>()
  for (const card of cards) {
    const cx = card.x + NODE_WIDTH / 2
    const cy = card.y + NODE_HEIGHT / 2
    const inside = (frame: Box) => cx >= frame.x && cx <= frame.x + frame.width && cy >= frame.y && cy <= frame.y + frame.height
    const own = frames.find(f => f.groupId === card.groupId)
    if (own && inside(own)) continue
    // The innermost (smallest) frame wins where frames overlap.
    const target = frames.filter(f => f.groupId !== card.groupId && inside(f))
      .sort((a, b) => a.width * a.height - b.width * b.height)[0]
    if (target) membership.set(card.id, target.groupId)
    else if (card.groupId !== undefined && own) membership.set(card.id, undefined)
  }
  return membership
}

/** Whether a card at `at` lies fully inside `rect`. */
export function cardInside(rect: Box, at: { x: number, y: number }): boolean {
  return at.x >= rect.x && at.y >= rect.y && at.x + NODE_WIDTH <= rect.x + rect.width && at.y + NODE_HEIGHT <= rect.y + rect.height
}

/**
 * Moves components after a drag and updates their group membership in the same undo step: a
 * component whose centre lands inside a group's frame on this page joins that group, and one
 * whose centre leaves its own group's frame leaves the group. Frames are compared as they were
 * before the move, since refitting afterwards would always grow a group around its members.
 */
export function dragNodes(positions: ReadonlyArray<{ nodeId: string, x: number, y: number }>, pageId?: string): Command {
  return {
    label: positions.length === 1 ? 'Move component' : `Move ${positions.length} components`,
    apply(doc) {
      const membership = groupsAfterDrag(layoutOf(doc, pageId).groups, positions.flatMap(({ nodeId, x, y }) => {
        const node = findNode(doc, nodeId)
        return node ? [{ id: node.id, groupId: node.groupId, x, y }] : []
      }))
      const moved = setPositions(doc, positions, pageId)
      if (membership.size === 0) return moved
      return pruneDangling({
        ...moved,
        nodes: moved.nodes.map(n => (membership.has(n.id) ? withGroupId(n, membership.get(n.id)) : n)),
      })
    },
  }
}

/**
 * The frame tool: the components lying fully inside `rect` on the page become one new group, as
 * one undo step. Refuses when the rectangle holds no component.
 */
export function frameGroup(rect: Box, pageId?: string, newId: IdSource = createId): { command: Command, groupId: string } {
  const groupId = newId()
  return {
    groupId,
    command: {
      label: 'Group components',
      apply(doc) {
        const enclosed = layoutOf(doc, pageId).nodes.filter(p => cardInside(rect, p)).map(p => p.nodeId)
        if (enclosed.length === 0) throw new CommandError('Draw the frame around the components to group.')
        return groupNodes(enclosed, () => groupId).command.apply(doc)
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
 * linked this way; the draft stays out of simulation until it is refined, and marks the plan as a draft.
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

/**
 * Turns a draft into the connection kind its endpoints allow, keeping its id and position in the
 * edge list so references and undo stay one step. Refused, with the matrix's reason, when the
 * endpoints have no allowed kind or the pair is already connected that way.
 */
export function refineDraft(edgeId: string): Command {
  return {
    label: 'Choose connection kind',
    apply(doc) {
      const edge = expectEntity(findEdge(doc, edgeId), 'The connection')
      if (edge.kind !== 'draft') throw new CommandError('This connection already has a kind.')
      const source = expectEntity(findNode(doc, edge.source.nodeId), 'The source component')
      const target = expectEntity(findNode(doc, edge.target.nodeId), 'The target component')
      const check = checkConnection(source, target, doc.edges.filter(item => item.id !== edgeId))
      if (!check.ok) throw new CommandError(check.reason)
      return replaceEdge(doc, edgeId, () => createEdge(check.kind, { id: edgeId, source, target, channelId: check.channelId }))
    },
  }
}

/** Records what the user means by a draft connection; an empty text removes it. */
export function setDraftIntent(edgeId: string, intent: string): Command {
  return updateEdge(edgeId, intent ? 'Describe draft connection' : 'Clear draft description', (edge) => {
    if (edge.kind !== 'draft') return edge
    return { ...edge, spec: intent ? { intent } : {} }
  }, 'intent')
}

/** Describes what a "uses" relationship means, or clears the description. */
export function setUsesDescription(edgeId: string, description: string): Command {
  return updateEdge(edgeId, description ? 'Describe relationship' : 'Clear relationship description', (edge) => {
    if (edge.kind !== 'uses') return edge
    return { ...edge, spec: description ? { description } : {} }
  }, 'description')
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
      // operation and scenario references before committing the replacement.
      return replaceEdge(doc, edgeId, current => ({
        ...current,
        source: { ...current.source, nodeId: sourceId },
        target: { ...current.target, nodeId: targetId },
      }) as Edge)
    },
  }
}

/** Points a publish or consume edge at another channel of its broker. */
export function setEdgeChannel(edgeId: string, channelId: string): Command {
  return updateEdge(edgeId, 'Change channel', (edge) => {
    if (edge.kind === 'publish') return { ...edge, target: { nodeId: edge.target.nodeId, channelId } }
    if (edge.kind === 'consume') return { ...edge, source: { nodeId: edge.source.nodeId, channelId } }
    return edge
  })
}

export interface Selection {
  nodeIds: readonly string[]
  edgeIds: readonly string[]
}

/**
 * Deletes components and connections from the project (every page), and annotations from the
 * page `pageId`, as one undo step.
 */
export function deleteElements(selection: Selection & { annotationIds?: readonly string[] }, pageId?: string): Command {
  const annotations = selection.annotationIds ?? []
  const count = selection.nodeIds.length + selection.edgeIds.length + annotations.length
  const single = selection.nodeIds.length === 1 ? 'Delete component' : selection.edgeIds.length === 1 ? 'Delete connection' : 'Delete shape'
  return {
    label: count === 1 ? single : `Delete ${count} items`,
    apply(doc) {
      const nodes = new Set(selection.nodeIds)
      const edges = new Set(selection.edgeIds)
      const gone = new Set(annotations)
      const target = annotations.length > 0 ? pageOf(doc, pageId).id : undefined
      return pruneDangling({
        ...doc,
        nodes: doc.nodes.filter(n => !nodes.has(n.id)),
        edges: doc.edges.filter(e => !edges.has(e.id)),
        pages: target === undefined ? doc.pages : doc.pages.map(p => (p.id === target ? { ...p, annotations: p.annotations.filter(a => !gone.has(a.id)) } : p)),
      })
    },
  }
}

/** Sets or clears a component's color, keeping the schema's property order (color follows groupId). */
export function setNodeColor(nodeId: string, color: ColorToken | undefined): Command {
  return updateNode(nodeId, color ? 'Change color' : 'Use default color', node => canonicalNode(node, { color: color ?? null }))
}

/** Changes how the names of these components are drawn (size, bold, italic), as one step. */
export function setNodeLabelStyle(nodeIds: readonly string[], change: { [K in keyof LabelStyle]?: LabelStyle[K] | null }): Command {
  const ids = new Set(nodeIds)
  return {
    label: 'Change text style',
    apply: doc => ({ ...doc, nodes: doc.nodes.map(n => (ids.has(n.id) ? canonicalNode(n, { style: mergeLabelStyle(n.style, change) ?? null }) : n)) }),
  }
}

/** Changes how a group's frame and name are drawn, as one step. Arrowheads do not apply to a group. */
export function setGroupStyle(groupId: string, change: { [K in keyof ShapeStyle]?: ShapeStyle[K] | null }): Command {
  return {
    label: 'Change group style',
    apply(doc) {
      if (!doc.groups.some(g => g.id === groupId)) throw new CommandError('That group no longer exists.')
      return { ...doc, groups: doc.groups.map(g => (g.id === groupId ? canonicalGroup(g, mergeShapeStyle(g.style, { ...change, arrowheads: undefined })) : g)) }
    },
  }
}

export function groupNodes(nodeIds: readonly string[], newId: IdSource = createId): { command: Command, groupId: string } {
  const groupId = newId()
  return {
    groupId,
    command: {
      label: 'Group components',
      apply(doc) {
        if (nodeIds.length === 0) throw new CommandError('Select components to group.')
        const members = new Set(nodeIds)
        const name = uniqueName('Group', doc.groups.map(g => g.name))
        const nodes = doc.nodes.map(n => (members.has(n.id) ? withGroupId(n, groupId) : n))
        // Pruning drops groups that lost their last member to this regrouping.
        return pruneDangling({ ...doc, nodes, groups: [...doc.groups, { id: groupId, name }] })
      },
    },
  }
}

export function ungroup(groupId: string): Command {
  return {
    label: 'Ungroup',
    apply: doc => pruneDangling({
      ...doc,
      nodes: doc.nodes.map(n => (n.groupId === groupId ? withGroupId(n, undefined) : n)),
      groups: doc.groups.filter(g => g.id !== groupId),
    }),
  }
}

/**
 * Moves a group as one: every member shown on the page moves by the offset (the frame refits to
 * them), in one undo step. Membership does not change.
 */
export function moveGroup(groupId: string, dx: number, dy: number, pageId?: string): Command {
  return {
    label: 'Move group',
    apply(doc) {
      if (!doc.groups.some(g => g.id === groupId)) throw new CommandError('That group no longer exists.')
      if (dx === 0 && dy === 0) return doc
      const members = new Set(doc.nodes.filter(n => n.groupId === groupId).map(n => n.id))
      const positions = layoutOf(doc, pageId).nodes.filter(p => members.has(p.nodeId)).map(p => ({ nodeId: p.nodeId, x: p.x + dx, y: p.y + dy }))
      return setPositions(doc, positions, pageId)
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

/** What the user does with the architecture style, and the provenance each choice records. */
export type StyleChoice
  = | { action: 'choose', style: ArchitectureStyle }
    | { action: 'confirm' }
    | { action: 'clear' }
    | { action: 'delegate' }

/**
 * Sets the style together with its provenance, so the two never disagree. Choosing a style or
 * confirming the current one records the user's decision; clearing leaves it unresolved; and
 * delegating leaves it to the coding agent, which also means no value.
 */
export function setStyle(choice: StyleChoice): Command {
  const labels = { choose: 'Choose architecture style', confirm: 'Confirm architecture style', clear: 'Clear architecture style', delegate: 'Leave architecture style to the coding agent' }
  return {
    label: labels[choice.action],
    apply(doc) {
      let style: ArchitectureStyle | null
      let decision: Decision
      switch (choice.action) {
        case 'choose':
          style = choice.style
          decision = { status: 'confirmed', source: 'user' }
          break
        case 'confirm':
          if (doc.style === null) throw new CommandError('There is no architecture style to confirm.')
          style = doc.style
          decision = { status: 'confirmed', source: 'user' }
          break
        case 'clear':
          style = null
          decision = { status: 'unresolved' }
          break
        case 'delegate':
          style = null
          decision = { status: 'delegated' }
          break
      }
      return { ...doc, style, design: { ...doc.design, system: { ...doc.design.system, styleDecision: decision } } }
    },
  }
}

export function addContract(kind: Contract['kind'], newId: IdSource = createId): { command: Command, contractId: string } {
  const contractId = newId()
  const base = { request: 'Request', response: 'Response', message: 'Message', entity: 'Entity' }[kind]
  return {
    contractId,
    command: {
      label: 'Add contract',
      apply(doc) {
        const name = uniqueName(base, doc.contracts.map(c => c.name), '')
        return { ...doc, contracts: [...doc.contracts, { id: contractId, name, kind, version: 1, fields: [] }] }
      },
    },
  }
}

export function updateContract(contractId: string, label: string, update: (contract: Contract) => Contract, coalesceKey?: string): Command {
  return {
    label,
    coalesceKey: coalesceKey && `contract:${contractId}:${coalesceKey}`,
    apply(doc) {
      expectEntity(doc.contracts.find(c => c.id === contractId), 'The contract')
      return { ...doc, contracts: doc.contracts.map(c => (c.id === contractId ? update(c) : c)) }
    },
  }
}

/** Where a contract is referenced; a contract can only be deleted when this is empty. */
export function contractUsages(doc: CascadeDocument, contractId: string): string[] {
  const usages: string[] = []
  for (const node of doc.nodes) {
    for (const op of operationsOf(node)) {
      const trigger = op.trigger
      const usesTrigger = trigger.type === 'http'
        ? trigger.requestContractId === contractId || trigger.responseContractId === contractId
        : trigger.contractId === contractId
      if (usesTrigger || op.steps.some(s => s.type === 'publish' && s.contractId === contractId)) usages.push(`${node.name}.${op.name}`)
    }
  }
  for (const contract of doc.contracts) {
    if (contract.id !== contractId && contract.fields.some(f => f.refContractId === contractId)) usages.push(contract.name)
  }
  return usages
}

export function deleteContract(contractId: string): Command {
  return {
    label: 'Delete contract',
    apply(doc) {
      const usages = contractUsages(doc, contractId)
      if (usages.length > 0) throw new CommandError(`The contract is used by ${usages.join(', ')}.`)
      return { ...doc, contracts: doc.contracts.filter(c => c.id !== contractId) }
    },
  }
}

export function addOperation(nodeId: string, trigger: 'http' | 'message', newId: IdSource = createId): { command: Command, operationId: string } {
  const operationId = newId()
  return {
    operationId,
    command: {
      label: 'Add operation',
      apply(doc) {
        const node = expectEntity(findNode(doc, nodeId), 'The component')
        if (!isServiceLike(node)) throw new CommandError('Only services and workers have operations.')
        if (trigger === 'message') {
          const consume = doc.edges.find(e => e.kind === 'consume' && e.target.nodeId === nodeId)
          if (!consume) throw new CommandError(`Connect a broker to ${node.name} before adding a message handler.`)
          return messageHandler(doc, consume.id, operationId)
        }
        if (node.kind === 'worker') throw new CommandError('Workers only process messages.')
        const name = uniqueName('Operation', node.spec.operations.map(o => o.name), '')
        const taken = new Set(node.spec.operations.map(o => o.trigger.type === 'http' ? o.trigger.path : ''))
        const path = uniqueName(`/${slugify(name)}`, taken, '-')
        const operation: Operation = { id: operationId, name, trigger: { type: 'http', method: 'POST', path }, steps: [] }
        return replaceNode(doc, nodeId, n => ({ ...n, spec: { ...(n as typeof node).spec, operations: [...node.spec.operations, operation] } }) as Node)
      },
    },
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

/** Sets or clears one of an HTTP trigger's contracts, keeping the schema's property order. */
export function withTriggerContract(trigger: HttpTrigger, key: 'requestContractId' | 'responseContractId', contractId: string | undefined): HttpTrigger {
  const request = key === 'requestContractId' ? contractId : trigger.requestContractId
  const response = key === 'responseContractId' ? contractId : trigger.responseContractId
  return {
    type: 'http',
    method: trigger.method,
    path: trigger.path,
    ...(request !== undefined ? { requestContractId: request } : {}),
    ...(response !== undefined ? { responseContractId: response } : {}),
  }
}

export function deleteOperation(nodeId: string, operationId: string): Command {
  return {
    label: 'Delete operation',
    apply(doc) {
      const node = expectEntity(findNode(doc, nodeId), 'The component')
      if (!isServiceLike(node)) return doc
      return pruneDangling(replaceNode(doc, nodeId, n => ({
        ...n, spec: { ...(n as typeof node).spec, operations: node.spec.operations.filter(o => o.id !== operationId) },
      }) as Node))
    },
  }
}

export function addChannel(brokerId: string, newId: IdSource = createId): Command {
  const channelId = newId()
  return {
    label: 'Add channel',
    apply(doc) {
      const broker = expectEntity(findNode(doc, brokerId), 'The broker')
      if (broker.kind !== 'broker') throw new CommandError('Only brokers have channels.')
      if (broker.spec.channels.length >= 32) throw new CommandError('A broker has at most 32 channels.')
      const name = uniqueName('channel', broker.spec.channels.map(c => c.name), '-')
      return replaceNode(doc, brokerId, n => ({ ...n, spec: { ...broker.spec, channels: [...broker.spec.channels, defaultChannel(channelId, name)] } }) as Node)
    },
  }
}

export function updateChannel(brokerId: string, channelId: string, label: string, update: (channel: Channel) => Channel, coalesceKey?: string): Command {
  return updateNode(brokerId, label, (node) => {
    if (node.kind !== 'broker') return node
    return { ...node, spec: { ...node.spec, channels: node.spec.channels.map(c => (c.id === channelId ? update(c) : c)) as typeof node.spec.channels } }
  }, coalesceKey && `channel:${channelId}:${coalesceKey}`)
}

export function deleteChannel(brokerId: string, channelId: string): Command {
  return {
    label: 'Delete channel',
    apply(doc) {
      const broker = expectEntity(findNode(doc, brokerId), 'The broker')
      if (broker.kind !== 'broker') return doc
      if (broker.spec.channels.length <= 1) throw new CommandError('A broker needs at least one channel.')
      return pruneDangling(replaceNode(doc, brokerId, () => ({ ...broker, spec: { ...broker.spec, channels: broker.spec.channels.filter(c => c.id !== channelId) as typeof broker.spec.channels } })))
    },
  }
}

export function setTrafficTarget(nodeId: string, operationId: string | undefined): Command {
  return updateNode(nodeId, 'Change traffic target', node => (node.kind === 'trafficSource'
    ? { ...node, spec: operationId === undefined ? {} : { operationId } }
    : node))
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

function messageHandler(doc: CascadeDocument, edgeId: string, operationId: string, newContractId: string = createId()): CascadeDocument {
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

function publishedContract(doc: CascadeDocument, brokerId: string, channelId: string): Contract | undefined {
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

/** Adds steady traffic from the first traffic source to a scenario. */
export function addScenarioTraffic(scenarioId: string, newId: IdSource = createId): Command {
  const trafficId = newId()
  return {
    label: 'Add traffic',
    apply(doc) {
      const source = expectEntity(doc.nodes.find(n => n.kind === 'trafficSource'), 'A traffic source')
      const scenarios = doc.simulation.scenarios.map((s): Scenario => (s.id === scenarioId
        ? { ...s, traffic: [...s.traffic, { id: trafficId, sourceNodeId: source.id, pattern: { type: 'constant', rps: DEFAULT_TRAFFIC_RPS } }] }
        : s))
      return { ...doc, simulation: { ...doc.simulation, scenarios } }
    },
  }
}

/**
 * Minimum space kept between an added component and existing ones. Each connection handle's
 * pointer target reaches 24 px outward from its card edge (ArchNode), so two facing targets need
 * 48 px to stay apart: with less, a drag that starts at one card's handle can begin on its
 * neighbor's.
 */
const PLACEMENT_GAP = 48

/** The position for a node added without a drop point: right of the rightmost node, or the origin. */
export function nextFreePosition(
  doc: CascadeDocument,
  near?: { x: number, y: number },
  within?: { x: number, y: number, width: number, height: number },
  pageId?: string,
): { x: number, y: number } {
  const layout = layoutOf(doc, pageId)
  const placed = [...layout.nodes, ...layout.services ?? [], ...layout.stages ?? []]
  if (near) {
    // Searches outward from `near`, row by row, for a spot where the new card overlaps no
    // existing one (with a gap), so an added component never hides another. With `within` (the
    // visible area, in flow coordinates), spots that leave the card partly outside it are skipped
    // first; the unconstrained search runs only when no free spot fits there.
    const overlaps = (x: number, y: number) => placed.some(p =>
      x < p.x + NODE_WIDTH + PLACEMENT_GAP && p.x < x + NODE_WIDTH + PLACEMENT_GAP
      && y < p.y + NODE_HEIGHT + PLACEMENT_GAP && p.y < y + NODE_HEIGHT + PLACEMENT_GAP)
    const inside = (x: number, y: number) => !within
      || (x >= within.x && y >= within.y && x + NODE_WIDTH <= within.x + within.width && y + NODE_HEIGHT <= within.y + within.height)
    for (const fits of within ? [inside, () => true] : [() => true]) {
      for (let ring = 0; ring < 20; ring++) {
        for (let dy = -ring; dy <= ring; dy++) {
          for (let dx = -ring; dx <= ring; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue
            const x = near.x + dx * (NODE_WIDTH + PLACEMENT_GAP)
            const y = near.y + dy * (NODE_HEIGHT + PLACEMENT_GAP)
            if (fits(x, y) && !overlaps(x, y)) return { x, y }
          }
        }
      }
    }
    return near
  }
  if (placed.length === 0) return { x: 0, y: 0 }
  const maxX = Math.max(...placed.map(p => p.x))
  const rightmost = placed.find(p => p.x === maxX)!
  return { x: maxX + 300, y: rightmost.y }
}

export type StepChoice
  = | { type: 'call', edgeId: string }
    | { type: 'publish', edgeId: string }
    | { type: 'query', edgeId: string, mode: 'read' | 'write' }
    | { type: 'cacheGet' | 'cacheSet', edgeId: string }

/**
 * Appends a step to an operation. A call to a service targets its first HTTP operation. A publish
 * sends the contract already published on that channel, else the first message contract, else a
 * new contract named after the channel; it uses the transactional outbox when the component has a
 * database to store the outbox in.
 */
export function addStep(nodeId: string, operationId: string, choice: StepChoice, newId: IdSource = createId): Command {
  const contractId = newId()
  return {
    label: 'Add step',
    apply(doc) {
      const node = expectEntity(findNode(doc, nodeId), 'The component')
      const edge = expectEntity(findEdge(doc, choice.edgeId), 'The connection')
      let next = doc
      let step: OperationStep
      switch (choice.type) {
        case 'call': {
          const target = expectEntity(findNode(doc, edge.target.nodeId), 'The called component')
          if (isServiceLike(target)) {
            const operation = target.spec.operations.find(o => o.trigger.type === 'http')
            if (!operation) throw new CommandError(`${target.name} has no HTTP operation to call. Add one first.`)
            step = { type: 'call', edgeId: edge.id, operationId: operation.id }
          }
          else {
            step = { type: 'call', edgeId: edge.id }
          }
          break
        }
        case 'publish': {
          if (edge.kind !== 'publish') throw new CommandError('Publish steps need a publish connection.')
          let contract = publishedContract(doc, edge.target.nodeId, edge.target.channelId) ?? doc.contracts.find(c => c.kind === 'message')
          if (!contract) {
            const broker = findNode(doc, edge.target.nodeId)
            const channel = broker?.kind === 'broker' ? broker.spec.channels.find(c => c.id === edge.target.channelId) : undefined
            contract = { id: contractId, name: uniqueName(toIdentifier(channel?.name ?? 'message', 'Message'), doc.contracts.map(c => c.name), ''), kind: 'message', version: 1, fields: [] }
            next = { ...next, contracts: [...next.contracts, contract] }
          }
          const hasDatabase = doc.edges.some(e => e.kind === 'persistence' && e.source.nodeId === nodeId)
          step = { type: 'publish', edgeId: edge.id, contractId: contract.id, delivery: hasDatabase ? 'transactional-outbox' : 'direct' }
          break
        }
        case 'query':
          step = { type: 'query', edgeId: edge.id, mode: choice.mode }
          break
        default:
          step = { type: choice.type, edgeId: edge.id }
      }
      if (!isServiceLike(node)) throw new CommandError('Only services and workers have operations.')
      return replaceOperation(next, nodeId, operationId, op => ({ ...op, steps: [...op.steps, step] }))
    },
  }
}
