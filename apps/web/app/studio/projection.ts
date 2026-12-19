// Projects the document onto the canvas: one flow node per component, one background node per
// group, one flow edge per connection. The canvas owns transient state (measured sizes, selection,
// in-progress drags); everything else is derived from the document on each change.
import type { CascadeDocument, Edge, EdgeKind, Node as ModelNode, NodeKind } from '@cascade/model'
import type { Edge as FlowEdgeBase, Node } from '@xyflow/vue'
import type { StatusKind } from '~/components/common/StatusBadge.vue'
import type { ValidationIssue } from '~/engine/protocol'
import { EDGE_KIND_LABEL } from './connectionRules'
import { NODE_HEIGHT, NODE_WIDTH } from './documentEdits'
import { NODE_KIND_INFO } from './nodeKinds'

export interface ArchNodeData extends Record<string, unknown> {
  kind: NodeKind
  name: string
  subtitle: string
  status: { kind: StatusKind, label: string } | null
}

export interface GroupNodeData extends Record<string, unknown> {
  name: string
}

export interface ArchEdgeData extends Record<string, unknown> {
  kind: EdgeKind
  label: string
  /** Validation state, shown on the label. */
  problem: 'error' | 'warning' | null
}

/** Group background nodes use this id prefix, so they never collide with component ids. */
export const GROUP_NODE_PREFIX = 'group:'

/** Fields of a flow node or edge the canvas maintains; carried over when the projection is rebuilt. */
export interface CanvasState {
  selected?: boolean
  measured?: { width?: number, height?: number }
}

/** Group background nodes use this node type; the name avoids the flow's built-in "group" type. */

export type ArchFlowNode = Node<ArchNodeData, 'arch'>
export type GroupFlowNode = Node<GroupNodeData, 'archGroup'>
export type FlowNode = ArchFlowNode | GroupFlowNode
export type FlowEdge = FlowEdgeBase<ArchEdgeData, 'arch'>

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

function formatDuration(ms: number): string {
  if (ms % 3_600_000 === 0) return plural(ms / 3_600_000, 'hour')
  if (ms % 60_000 === 0) return `${ms / 60_000} min`
  if (ms % 1000 === 0) return `${ms / 1000} s`
  return `${ms} ms`
}

/** Second line of a node card: the settings that matter most for its kind. */
export function nodeSubtitle(node: ModelNode, doc: CascadeDocument): string {
  switch (node.kind) {
    case 'trafficSource': {
      const active = doc.simulation.scenarios.find(s => s.id === doc.simulation.activeScenarioId)
      const profiles = active?.traffic.filter(t => t.sourceNodeId === node.id).length ?? 0
      return profiles === 0 ? 'No traffic in active scenario' : plural(profiles, 'traffic profile')
    }
    case 'gateway': {
      const routes = doc.edges.filter(e => e.kind === 'http' && e.source.nodeId === node.id).length
      return `HTTP · ${plural(routes, 'route')}${node.spec.rateLimit ? ' · rate limited' : ''}`
    }
    case 'service':
    case 'worker':
      return `${plural(node.spec.replicas, 'replica')} · ${plural(node.spec.operations.length, 'operation')}`
    case 'broker':
      return node.spec.channels.length === 1 ? node.spec.channels[0]!.name : plural(node.spec.channels.length, 'channel')
    case 'database':
      return node.spec.family === 'postgresql' ? 'PostgreSQL' : 'SQL Server'
    case 'cache':
      return `Redis-compatible · TTL ${formatDuration(node.spec.ttlMs)}`
    case 'external':
      return node.spec.baseUrlEnvVar
  }
}

export interface IssueSummary {
  errors: number
  warnings: number
}

/**
 * The issues of `report` when it was produced for `doc`, otherwise none. Views that mark
 * components or connections use this, so an edit never shows the previous report's results
 * on a changed graph while the next check runs.
 */
export function currentIssues(report: { readonly issues: readonly ValidationIssue[] } | null | undefined, validatedDoc: unknown, doc: unknown): readonly ValidationIssue[] {
  return validatedDoc === doc ? report?.issues ?? [] : []
}

/** Issue counts per node id and per edge id. */
export function summarizeIssues(issues: readonly ValidationIssue[]): { nodes: Map<string, IssueSummary>, edges: Map<string, IssueSummary> } {
  const nodes = new Map<string, IssueSummary>()
  const edges = new Map<string, IssueSummary>()
  const add = (map: Map<string, IssueSummary>, id: string, issue: ValidationIssue) => {
    const entry = map.get(id) ?? { errors: 0, warnings: 0 }
    if (issue.severity === 'error') entry.errors++
    else if (issue.severity === 'warning') entry.warnings++
    map.set(id, entry)
  }
  for (const issue of issues) {
    if (issue.target.nodeId) add(nodes, issue.target.nodeId, issue)
    if (issue.target.edgeId) add(edges, issue.target.edgeId, issue)
  }
  return { nodes, edges }
}

function nodeStatus(summary: IssueSummary | undefined, validated: boolean): ArchNodeData['status'] {
  if (!validated) return null
  if (!summary || (summary.errors === 0 && summary.warnings === 0)) return { kind: 'healthy', label: 'Valid' }
  if (summary.errors > 0) return { kind: 'failed', label: plural(summary.errors, 'error') }
  return { kind: 'degraded', label: plural(summary.warnings, 'warning') }
}

/**
 * Chooses which sides an edge leaves and enters by, from the nodes' relative positions: the
 * source side that faces the target, and the target side that faces the source.
 */
export function edgeHandles(source: { x: number, y: number }, target: { x: number, y: number }): { sourceHandle: string, targetHandle: string } {
  const dx = target.x - source.x
  const dy = target.y - source.y
  if (Math.abs(dx) * NODE_HEIGHT >= Math.abs(dy) * NODE_WIDTH) {
    return dx >= 0 ? { sourceHandle: 'right', targetHandle: 'left' } : { sourceHandle: 'left', targetHandle: 'right' }
  }
  return dy >= 0 ? { sourceHandle: 'bottom', targetHandle: 'top' } : { sourceHandle: 'top', targetHandle: 'bottom' }
}

export interface ProjectionInput {
  doc: CascadeDocument
  issues: readonly ValidationIssue[]
  /** False until the first report for this document arrives; statuses are hidden until then. */
  validated: boolean
  editable: boolean
  compact?: boolean
  previousNodes: ReadonlyMap<string, CanvasState>
  previousEdges: ReadonlyMap<string, CanvasState>
}

function carry<T extends CanvasState>(item: T, previous: CanvasState | undefined): T {
  if (previous?.selected) item.selected = true
  if (previous?.measured) item.measured = previous.measured
  return item
}

export function projectNodes(input: ProjectionInput): FlowNode[] {
  const { doc, editable } = input
  const positions = new Map(doc.layout.nodes.map(p => [p.nodeId, p]))
  const { nodes: issuesByNode } = summarizeIssues(input.issues)
  const result: FlowNode[] = []

  for (const bounds of doc.layout.groups) {
    const group = doc.groups.find(g => g.id === bounds.groupId)
    if (!group) continue
    const id = `${GROUP_NODE_PREFIX}${group.id}`
    result.push(carry<GroupFlowNode>({
      id,
      type: 'archGroup',
      position: { x: bounds.x, y: bounds.y },
      data: { name: group.name },
      width: bounds.width,
      height: bounds.height,
      draggable: false,
      connectable: false,
      zIndex: -1,
      ariaLabel: `Group ${group.name}`,
    }, input.previousNodes.get(id)))
  }

  doc.nodes.forEach((node, index) => {
    const position = positions.get(node.id) ?? { x: index * 280, y: 0 }
    const status = nodeStatus(issuesByNode.get(node.id), input.validated)
    result.push(carry<ArchFlowNode>({
      id: node.id,
      type: 'arch',
      position: { x: position.x, y: position.y },
      data: { kind: node.kind, name: node.name, subtitle: input.compact ? NODE_KIND_INFO[node.kind].label : nodeSubtitle(node, doc), status },
      // The card has a fixed size. Declaring it lets the flow lay out and show the node at once,
      // including after the projection is rebuilt, instead of hiding it until it is re-measured.
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      draggable: editable,
      connectable: editable,
      ariaLabel: `${node.name}, ${node.kind}${status ? `, ${status.label}` : ''}`,
    }, input.previousNodes.get(node.id)))
  })
  return result
}

export function projectEdges(input: ProjectionInput): FlowEdge[] {
  const { doc } = input
  const positions = new Map(doc.layout.nodes.map(p => [p.nodeId, p]))
  const names = new Map(doc.nodes.map(n => [n.id, n.name]))
  // Like node statuses, edge problems wait for a report on the current document, so an edit
  // never shows the previous report's markers on a changed graph.
  const { edges: issuesByEdge } = summarizeIssues(input.validated ? input.issues : [])
  return doc.edges.map((edge: Edge) => {
    const source = positions.get(edge.source.nodeId) ?? { x: 0, y: 0 }
    const target = positions.get(edge.target.nodeId) ?? { x: 0, y: 0 }
    const issues = issuesByEdge.get(edge.id)
    const label = EDGE_KIND_LABEL[edge.kind]
    return carry<FlowEdge>({
      id: edge.id,
      type: 'arch',
      source: edge.source.nodeId,
      target: edge.target.nodeId,
      ...edgeHandles(source, target),
      data: { kind: edge.kind, label, problem: issues?.errors ? 'error' : issues?.warnings ? 'warning' : null },
      ariaLabel: `${label} connection from ${names.get(edge.source.nodeId)} to ${names.get(edge.target.nodeId)}`,
    }, input.previousEdges.get(edge.id))
  })
}
