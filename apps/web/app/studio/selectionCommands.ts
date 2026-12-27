import { createId, reachableOperations } from '@cascade/model'
import type { CascadeDocument, Channel, Edge, Node, NodePosition } from '@cascade/model'
import { NAME_MAX_LENGTH } from '~/utils/projectForm'
import { CommandError, moveNodes, nextFreePosition, type Command, type IdSource } from './commands'
import { isServiceLike, layoutOf, operationsOf, pruneDangling, setPositions, slugify, uniqueName, uniqueSlug, withGroupId } from './documentEdits'

export type Placement = 'align-x' | 'align-y' | 'distribute-x' | 'distribute-y'

/** The cards in a line: aligned to the first one, or spread evenly between the outer two. */
export function arrangedPositions<T extends { x: number, y: number }>(cards: readonly T[], placement: Placement): T[] {
  const axis = placement.endsWith('x') ? 'x' : 'y'
  const positions = [...cards].sort((a, b) => a[axis] - b[axis])
  const first = positions[0]
  if (!first) return []
  const distribute = placement.startsWith('distribute')
  const distance = positions.at(-1)![axis] - first[axis]
  const interval = distribute && positions.length > 1 ? distance / (positions.length - 1) : 0
  return positions.map((position, index) => ({ ...position, [axis]: first[axis] + index * interval }))
}

export function arrangeComponents(doc: CascadeDocument, nodeIds: readonly string[], placement: Placement, pageId?: string): Command {
  const selected = new Set(nodeIds)
  const positions = layoutOf(doc, pageId).nodes.filter(position => selected.has(position.nodeId))
  return {
    ...moveNodes(arrangedPositions(positions, placement), pageId),
    label: placement.startsWith('distribute') ? 'Distribute components' : 'Align components',
  }
}

export interface ComponentClipboard {
  projectId: string
  nodes: Node[]
  edges: Edge[]
  positions: NodePosition[]
}

/** A same-project clipboard contains the induced subgraph, with positions from the page copied from. Contracts stay shared. */
export function copyComponents(doc: CascadeDocument, nodeIds: readonly string[], pageId?: string): ComponentClipboard {
  const selected = new Set(nodeIds)
  const subgraph = pruneDangling({
    ...doc,
    nodes: doc.nodes.filter(node => selected.has(node.id)),
    groups: [],
  })
  return { projectId: doc.id, nodes: subgraph.nodes, edges: subgraph.edges, positions: layoutOf(subgraph, pageId).nodes }
}

function allocateCopyIds(clipboard: ComponentClipboard, newId: IdSource) {
  const nodes = new Map(clipboard.nodes.map(node => [node.id, newId()]))
  const edges = new Map(clipboard.edges.map(edge => [edge.id, { id: newId(), edge }]))
  const operations = new Map(clipboard.nodes.map(node => [node.id, new Map(operationsOf(node).map(operation => [operation.id, newId()]))]))
  const channels = new Map(clipboard.nodes.flatMap(node => node.kind === 'broker'
    ? [[node.id, new Map(node.spec.channels.map(channel => [channel.id, newId()]))] as const]
    : []))
  return { nodes, edges, operations, channels }
}

type CopyIds = ReturnType<typeof allocateCopyIds>

function cloneEdge(edge: Edge, ids: CopyIds): Edge {
  const id = ids.edges.get(edge.id)!.id
  const source = { nodeId: ids.nodes.get(edge.source.nodeId)! }
  const target = { nodeId: ids.nodes.get(edge.target.nodeId)! }
  if (edge.kind === 'publish') {
    return { ...edge, id, source, target: { ...target, channelId: ids.channels.get(edge.target.nodeId)!.get(edge.target.channelId)! } }
  }
  if (edge.kind === 'consume') {
    return { ...edge, id, source: { ...source, channelId: ids.channels.get(edge.source.nodeId)!.get(edge.source.channelId)! }, target }
  }
  return { ...edge, id, source, target }
}

function cloneNode(node: Node, name: string, slug: string, clipboard: ComponentClipboard, ids: CopyIds): Node {
  const identity = { id: ids.nodes.get(node.id)!, name, slug }
  if (node.kind === 'broker') {
    const [first, ...rest] = node.spec.channels
    const copyChannel = (channel: Channel) => ({ ...channel, id: ids.channels.get(node.id)!.get(channel.id)! })
    const channels: [Channel, ...Channel[]] = [copyChannel(first), ...rest.map(copyChannel)]
    return { ...node, ...identity, spec: { ...node.spec, channels } }
  }
  if (node.kind === 'trafficSource' && node.spec.operationId) {
    const reachable = reachableOperations(node.id, clipboard.edges, new Map(clipboard.nodes.map(item => [item.id, item])))
    const operation = reachable.find(item => item.operationId === node.spec.operationId)
    return { ...node, ...identity, spec: operation ? { operationId: ids.operations.get(operation.nodeId)!.get(operation.operationId)! } : {} }
  }
  if (!isServiceLike(node)) return { ...node, ...identity }
  const operations = node.spec.operations.map((operation) => {
    const id = ids.operations.get(node.id)!.get(operation.id)!
    const trigger = operation.trigger.type === 'message'
      ? { ...operation.trigger, edgeId: ids.edges.get(operation.trigger.edgeId)!.id }
      : operation.trigger
    const steps = operation.steps.map((step) => {
      const edge = ids.edges.get(step.edgeId)!
      if (step.type === 'call' && step.operationId) {
        return { ...step, edgeId: edge.id, operationId: ids.operations.get(edge.edge.target.nodeId)!.get(step.operationId)! }
      }
      return { ...step, edgeId: edge.id }
    })
    return { ...operation, id, trigger, steps }
  })
  return node.kind === 'service'
    ? { ...node, ...identity, spec: { ...node.spec, operations } }
    : { ...node, ...identity, spec: { ...node.spec, operations } }
}

export function pasteComponents(clipboard: ComponentClipboard, newId: IdSource = createId, pageId?: string): { command: Command, nodeIds: string[] } {
  const ids = allocateCopyIds(clipboard, newId)
  return {
    nodeIds: [...ids.nodes.values()],
    command: {
      label: 'Paste components',
      apply(doc) {
        if (doc.id !== clipboard.projectId) throw new CommandError('These components were copied from another project.')
        const names = new Set(doc.nodes.map(node => node.name))
        const slugs = new Set(doc.nodes.map(node => node.slug))
        const nodes = clipboard.nodes.map((node) => {
          const name = uniqueName(node.name.slice(0, NAME_MAX_LENGTH - 8).trimEnd() + ' copy', names)
          const slug = uniqueSlug(slugify(name), slugs)
          names.add(name)
          slugs.add(slug)
          return cloneNode(withGroupId(node, undefined), name, slug, clipboard, ids)
        })
        const origin = nextFreePosition(doc, undefined, undefined, pageId)
        const firstX = Math.min(...clipboard.positions.map(position => position.x))
        const firstY = Math.min(...clipboard.positions.map(position => position.y))
        const original = new Map(clipboard.positions.map(position => [position.nodeId, position]))
        const positions = clipboard.nodes.map((node, index) => {
          const position = original.get(node.id)
          return {
            nodeId: ids.nodes.get(node.id)!,
            x: origin.x + (position ? position.x - firstX : index * 260),
            y: origin.y + (position ? position.y - firstY : 0),
          }
        })
        return setPositions({
          ...doc,
          nodes: [...doc.nodes, ...nodes],
          edges: [...doc.edges, ...clipboard.edges.map(edge => cloneEdge(edge, ids))],
        }, positions, pageId)
      },
    },
  }
}
