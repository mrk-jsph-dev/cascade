import type { Component, InjectionKey, ShallowRef } from 'vue'
// Projects the document onto the canvas: one flow node per component, one background node per
// group, one flow edge per connection. The canvas owns transient state (measured sizes, selection,
// in-progress drags); everything else is derived from the document on each change.
import type { Annotation, CascadeDocument, ColorToken, CustomIcon, Edge, LabelStyle, Node as ModelNode, NodeKind, ShapeStyle } from '@cascade/model'
import type { Edge as FlowEdgeBase, Node } from '@xyflow/vue'
import type { StatusKind } from '~/components/common/StatusBadge.vue'
import type { CatalogBundle } from '~/engine/catalog'
import type { ValidationIssue } from '~/engine/protocol'
import { EDGE_KIND_LABEL, type ConnectionKind } from './connectionRules'
import { layoutOf, NODE_HEIGHT, NODE_WIDTH } from './documentEdits'
import { isDescribedKind, KIND_DEFINITION, KIND_LABEL, TONE_COLOR } from './kindCatalog'
import type { OverlayChip } from './overlays'

export interface ArchNodeData extends Record<string, unknown> {
  /** `cloudService` on a cloud page and `stage` on a pipeline page, where `glyph` is the card's icon. */
  kind: NodeKind | 'cloudService' | 'stage'
  glyph?: Component
  name: string
  /** The component's own color, or its kind's default. */
  color: ColorToken
  /** A custom component's chosen icon. */
  icon?: CustomIcon
  /** How the name is drawn (size, bold, italic), when it is not the default. */
  labelStyle?: LabelStyle
  subtitle: string
  status: { kind: StatusKind, label: string } | null
  /** Overlay or review annotations shown under the card. */
  chips?: readonly OverlayChip[]
}

export interface GroupNodeData extends Record<string, unknown> {
  name: string
  /** How the frame and name are drawn, when not the default. */
  style?: ShapeStyle
  /** Name of the page the group links to, if any. */
  linkPageName?: string
  linkPageId?: string
}

export interface AnnotationNodeData extends Record<string, unknown> {
  annotation: Annotation
  /** For an arrow, its points relative to the node's top left corner. */
  points?: ReadonlyArray<{ x: number, y: number }>
  linkPageName?: string
}

export interface ArchEdgeData extends Record<string, unknown> {
  /** `cloud` between services, `wait` between pipeline stages. */
  kind: ConnectionKind | 'cloud' | 'wait'
  /** Empty for a cloud connection the user has not labelled, and between stages. */
  label: string
  /** Validation state, shown on the label. */
  problem: 'error' | 'warning' | null
  chips?: readonly OverlayChip[]
  /** Areas under cards taken by their chips; the label moves below any it would land in. */
  avoid?: readonly ChipBlock[]
}

/** A card's chip column in flow coordinates. */
export interface ChipBlock {
  left: number
  top: number
  right: number
  bottom: number
}

// Chip column geometry, matching ArchNode: centered under the card after an 8 px gap, at most
// 280 px wide, one 24 px chip per row with 4 px between rows.
const CHIP_GAP = 8
const CHIP_COLUMN_WIDTH = 280
const CHIP_ROW = 28
// Half the size of a connection label pill, with a little clearance.
const LABEL_HALF_WIDTH = 40
const LABEL_HALF_HEIGHT = 12

/**
 * Layer for group frames and box, note and text annotations. The canvas library adds 1000 to a
 * selected node's z-index (SELECTED_NODE_Z in @xyflow/system), so a selected frame or shape
 * reaches -1 and still sits under the cards at 0: pressing a card inside it grabs the card.
 * Boundaries sit one below; arrows sit at 1, over the cards.
 */
const UNDER_CARDS_Z = -1001

/** Where each annotated card's chips sit. */
export function chipBlocks(doc: CascadeDocument, annotations: CanvasAnnotations | undefined, pageId?: string): ChipBlock[] {
  if (!annotations) return []
  const positions = new Map(layoutOf(doc, pageId).nodes.map(p => [p.nodeId, p]))
  const blocks: ChipBlock[] = []
  for (const [nodeId, chips] of annotations.nodes) {
    const position = positions.get(nodeId)
    if (!position || chips.length === 0) continue
    const center = position.x + NODE_WIDTH / 2
    const top = position.y + NODE_HEIGHT + CHIP_GAP
    blocks.push({ left: center - CHIP_COLUMN_WIDTH / 2, top, right: center + CHIP_COLUMN_WIDTH / 2, bottom: top + chips.length * CHIP_ROW })
  }
  return blocks
}

/**
 * A label position that does not overlap any chip column: a label that would land in one moves
 * straight down to just below it. Repeats in case that spot is inside another column; each move
 * clears one block, so it ends after at most `blocks.length` moves.
 */
export function clearOfChips(point: { x: number, y: number }, blocks: readonly ChipBlock[]): { x: number, y: number } {
  const { x } = point
  let { y } = point
  for (let moves = 0; moves < blocks.length; moves++) {
    const hit = blocks.find(b => x + LABEL_HALF_WIDTH > b.left && x - LABEL_HALF_WIDTH < b.right && y + LABEL_HALF_HEIGHT > b.top && y - LABEL_HALF_HEIGHT < b.bottom)
    if (!hit) break
    y = hit.bottom + LABEL_HALF_HEIGHT + 4
  }
  return { x, y }
}

export interface BoundaryNodeData extends Record<string, unknown> {
  name: string
}

/** Annotations layered over the architecture by an overlay or the design review; never stored. */
export interface CanvasAnnotations {
  nodes: ReadonlyMap<string, readonly OverlayChip[]>
  edges: ReadonlyMap<string, readonly OverlayChip[]>
  boundaries: ReadonlyArray<{ id: string, name: string, nodeIds: readonly string[] }>
}

/** Group background nodes use this id prefix, so they never collide with component ids. */
export const GROUP_NODE_PREFIX = 'group:'
/** Set by the canvas to the id of the group whose name should open for editing. */
export const RENAME_GROUP: InjectionKey<ShallowRef<string | null>> = Symbol('rename-group')
/** Boundary nodes drawn by an overlay; like groups they are not components. */
export const BOUNDARY_NODE_PREFIX = 'boundary:'
/** Annotation nodes (shapes, text, notes, arrows); never components. */
export const ANNOTATION_NODE_PREFIX = 'annotation:'

/** Whether a flow node id is a component's (not a group, boundary or annotation). */
export function isComponentNodeId(id: string): boolean {
  return !id.startsWith(GROUP_NODE_PREFIX) && !id.startsWith(BOUNDARY_NODE_PREFIX) && !id.startsWith(ANNOTATION_NODE_PREFIX)
}

/** Padding around an arrow's points inside its node, so its head and stroke are not clipped. */
export const ARROW_PADDING = 12

/** Fields of a flow node or edge the canvas maintains; carried over when the projection is rebuilt. */
export interface CanvasState {
  selected?: boolean
  measured?: { width?: number, height?: number }
}

/** Group background nodes use this node type; the name avoids the flow's built-in "group" type. */

export type ArchFlowNode = Node<ArchNodeData, 'arch'>
export type GroupFlowNode = Node<GroupNodeData, 'archGroup'>
export type BoundaryFlowNode = Node<BoundaryNodeData, 'archBoundary'>
export type AnnotationFlowNode = Node<AnnotationNodeData, 'annotation'>
export type FlowNode = ArchFlowNode | GroupFlowNode | BoundaryFlowNode | AnnotationFlowNode
export type FlowEdge = FlowEdgeBase<ArchEdgeData, 'arch'>

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

function formatDuration(ms: number): string {
  if (ms % 3_600_000 === 0) return plural(ms / 3_600_000, 'hour')
  if (ms % 60_000 === 0) return `${ms / 60_000} min`
  if (ms % 1000 === 0) return `${ms / 1000} s`
  return `${ms} ms`
}

/**
 * The card subtitle of a component Cascade does not simulate: its chosen technology when one is
 * recorded (the label from `choiceLabels`, choice id to label), else what it is. The card says
 * "Not simulated" in its tooltip and accessible name, and Details says it in words, so the
 * subtitle stays short enough not to truncate.
 */
export function describedSubtitle(node: ModelNode, doc: CascadeDocument, choiceLabels?: ReadonlyMap<string, string>): string {
  const chosen = doc.design.technologies
    .filter(t => t.scope.level === 'component' && t.scope.targetId === node.id && t.choice !== undefined)
    .map(t => choiceLabels?.get(t.choice!))
    .find(label => label !== undefined)
  return chosen ?? kindName(node)
}

/** Second line of a node card: the settings that matter most for its kind. */

export function nodeSubtitle(node: ModelNode, doc: CascadeDocument, choiceLabels?: ReadonlyMap<string, string>): string {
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
    case 'custom':
    case 'webApp':
    case 'mobileApp':
    case 'function':
    case 'identityProvider':
    case 'objectStorage':
    case 'cdn':
    case 'modelProvider':
    case 'modelGateway':
    case 'vectorIndex':
    case 'agent':
    case 'toolServer':
      // The Outline lists components as text with no tooltip, so the marker stays in the line.
      return `${describedSubtitle(node, doc, choiceLabels)} · not simulated`
  }
}

/** The color a component is drawn in: its own, or its kind's default. */
export function nodeColor(node: ModelNode): ColorToken {
  return node.color ?? TONE_COLOR[KIND_DEFINITION[node.kind].tone]
}

/** The label of a component's kind, as cards and screen readers name it. */
export function kindName(node: ModelNode): string {
  return node.kind === 'custom' && node.spec.label ? node.spec.label : KIND_LABEL[node.kind]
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

export interface IssueCounts {
  nodes: Map<string, IssueSummary>
  edges: Map<string, IssueSummary>
  services: Map<string, IssueSummary>
  stages: Map<string, IssueSummary>
}

/** Issue counts per component, connection, cloud service and pipeline stage, by id. */
export function summarizeIssues(issues: readonly ValidationIssue[]): IssueCounts {
  const counts: IssueCounts = { nodes: new Map(), edges: new Map(), services: new Map(), stages: new Map() }
  const add = (map: Map<string, IssueSummary>, id: string | undefined, issue: ValidationIssue) => {
    if (id === undefined) return
    const entry = map.get(id) ?? { errors: 0, warnings: 0 }
    if (issue.severity === 'error') entry.errors++
    else if (issue.severity === 'warning') entry.warnings++
    map.set(id, entry)
  }
  for (const issue of issues) {
    add(counts.nodes, issue.target.nodeId, issue)
    add(counts.edges, issue.target.edgeId, issue)
    add(counts.services, issue.target.serviceId, issue)
    add(counts.stages, issue.target.stageId, issue)
  }
  return counts
}

export function nodeStatus(summary: IssueSummary | undefined, validated: boolean): ArchNodeData['status'] {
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
  /** The page shown; only its components, connections between them and annotations are projected. */
  pageId?: string
  issues: readonly ValidationIssue[]
  /** False until the first report for this document arrives; statuses are hidden until then. */
  validated: boolean
  editable: boolean
  compact?: boolean
  /** Catalog labels of component technology choices (choice id to label), for described components' subtitles. */
  choiceLabels?: ReadonlyMap<string, string>
  /** The catalog, once loaded: cloud services take their labels, icons and colors from it. */
  catalog?: CatalogBundle | null
  annotations?: CanvasAnnotations
  previousNodes: ReadonlyMap<string, CanvasState>
  previousEdges: ReadonlyMap<string, CanvasState>
}

export function carry<T extends CanvasState>(item: T, previous: CanvasState | undefined): T {
  if (previous?.selected) item.selected = true
  if (previous?.measured) item.measured = previous.measured
  return item
}

function chipText(chips: readonly OverlayChip[] | undefined): string {
  return chips?.length ? `, ${chips.map(c => c.label).join(', ')}` : ''
}

export function projectNodes(input: ProjectionInput): FlowNode[] {
  const { doc, editable } = input
  const layout = layoutOf(doc, input.pageId)
  const page = doc.pages.find(p => p.layout === layout)
  const pageNames = new Map(doc.pages.map(p => [p.id, p.name]))
  const positions = new Map(layout.nodes.map(p => [p.nodeId, p]))
  const { nodes: issuesByNode } = summarizeIssues(input.issues)
  const result: FlowNode[] = []

  for (const bounds of layout.groups) {
    const group = doc.groups.find(g => g.id === bounds.groupId)
    if (!group) continue
    const id = `${GROUP_NODE_PREFIX}${group.id}`
    // A group can be on several pages, its own link's target included, where the link would do nothing.
    // A view that shows no particular page cannot follow a link either.
    const followable = group.linkPageId !== undefined && input.pageId !== undefined && group.linkPageId !== page?.id
    const linkPageName = followable ? pageNames.get(group.linkPageId!) : undefined
    result.push(carry<GroupFlowNode>({
      id,
      type: 'archGroup',
      position: { x: bounds.x, y: bounds.y },
      data: { name: group.name, ...(group.style ? { style: group.style } : {}), ...(linkPageName === undefined ? {} : { linkPageName, linkPageId: group.linkPageId }) },
      width: bounds.width,
      height: bounds.height,
      // Dragging the frame moves the whole group: its members follow (see moveGroup).
      draggable: editable,
      connectable: false,
      zIndex: UNDER_CARDS_Z,
      ariaLabel: `Group ${group.name}`,
    }, input.previousNodes.get(id)))
  }

  const BOUNDARY_PADDING = 32
  const BOUNDARY_LABEL = 36
  for (const boundary of input.annotations?.boundaries ?? []) {
    const placed = boundary.nodeIds.flatMap(id => positions.get(id) ?? [])
    if (placed.length === 0) continue
    const left = Math.min(...placed.map(p => p.x)) - BOUNDARY_PADDING
    const top = Math.min(...placed.map(p => p.y)) - BOUNDARY_PADDING - BOUNDARY_LABEL
    const right = Math.max(...placed.map(p => p.x)) + NODE_WIDTH + BOUNDARY_PADDING
    // Room below the cards for their overlay chips.
    const bottom = Math.max(...placed.map(p => p.y)) + NODE_HEIGHT + BOUNDARY_PADDING + 24
    result.push({
      id: `${BOUNDARY_NODE_PREFIX}${boundary.id}`,
      type: 'archBoundary',
      position: { x: left, y: top },
      data: { name: boundary.name },
      width: right - left,
      height: bottom - top,
      draggable: false,
      connectable: false,
      selectable: false,
      focusable: false,
      zIndex: UNDER_CARDS_Z - 1,
    })
  }

  for (const annotation of page?.annotations ?? []) result.push(projectAnnotation(annotation, editable, pageNames, input.previousNodes))

  for (const node of doc.nodes) {
    const position = positions.get(node.id)
    if (!position) continue
    const status = nodeStatus(issuesByNode.get(node.id), input.validated)
    result.push(carry<ArchFlowNode>({
      id: node.id,
      type: 'arch',
      position: { x: position.x, y: position.y },
      data: {
        kind: node.kind,
        name: node.name,
        color: nodeColor(node),
        ...(node.style ? { labelStyle: node.style } : {}),
        ...(node.kind === 'custom' ? { icon: node.spec.icon } : {}),
        subtitle: isDescribedKind(node.kind) ? describedSubtitle(node, doc, input.choiceLabels) : input.compact ? kindName(node) : nodeSubtitle(node, doc),
        status,
        chips: input.annotations?.nodes.get(node.id),
      },
      // The card has a fixed size. Declaring it lets the flow lay out and show the node at once,
      // including after the projection is rebuilt, instead of hiding it until it is re-measured.
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      draggable: editable,
      connectable: editable,
      ariaLabel: `${node.name}, ${kindName(node)}${isDescribedKind(node.kind) ? ', not simulated' : ''}${status ? `, ${status.label}` : ''}${chipText(input.annotations?.nodes.get(node.id))}`,
    }, input.previousNodes.get(node.id)))
  }
  return result
}

const SHAPE_NAME: Record<Annotation['shape'], string> = {
  rectangle: 'Rectangle', ellipse: 'Ellipse', diamond: 'Diamond', text: 'Text', note: 'Note', arrow: 'Arrow',
}

/** A screen-reader name for an annotation: its shape and the start of its text. */
export function annotationLabel(annotation: Annotation): string {
  const text = annotation.text.replace(/\s+/g, ' ').trim()
  return text ? `${SHAPE_NAME[annotation.shape]}: ${text.length > 60 ? `${text.slice(0, 59)}…` : text}` : SHAPE_NAME[annotation.shape]
}

/** The rectangle an arrow's points span, padded so its head is not clipped. */
export function arrowBox(points: ReadonlyArray<{ x: number, y: number }>): { x: number, y: number, width: number, height: number } {
  const xs = points.map(p => p.x)
  const ys = points.map(p => p.y)
  const x = Math.min(...xs) - ARROW_PADDING
  const y = Math.min(...ys) - ARROW_PADDING
  return { x, y, width: Math.max(...xs) + ARROW_PADDING - x, height: Math.max(...ys) + ARROW_PADDING - y }
}

function projectAnnotation(annotation: Annotation, editable: boolean, pageNames: ReadonlyMap<string, string>, previous: ReadonlyMap<string, CanvasState>): AnnotationFlowNode {
  const id = `${ANNOTATION_NODE_PREFIX}${annotation.id}`
  const linkPageName = annotation.linkPageId === undefined ? undefined : pageNames.get(annotation.linkPageId)
  if (annotation.shape === 'arrow') {
    const points = annotation.points ?? []
    const box = arrowBox(points.length > 0 ? points : [{ x: 0, y: 0 }])
    return carry<AnnotationFlowNode>({
      id,
      type: 'annotation',
      position: { x: box.x, y: box.y },
      data: { annotation, points: points.map(p => ({ x: p.x - box.x, y: p.y - box.y })) },
      // The node's box only frames the arrow; only its stroke takes the pointer (see AnnotationNode).
      class: 'annotation-arrow',
      width: box.width,
      height: box.height,
      draggable: editable,
      connectable: false,
      zIndex: 1,
      ariaLabel: annotationLabel(annotation),
    }, previous.get(id))
  }
  return carry<AnnotationFlowNode>({
    id,
    type: 'annotation',
    position: { x: annotation.x ?? 0, y: annotation.y ?? 0 },
    data: { annotation, ...(linkPageName === undefined ? {} : { linkPageName }) },
    width: annotation.width ?? 120,
    height: annotation.height ?? 60,
    draggable: editable,
    connectable: false,
    zIndex: UNDER_CARDS_Z,
    ariaLabel: `${annotationLabel(annotation)}${linkPageName ? `, links to page ${linkPageName}` : ''}`,
  }, previous.get(id))
}

export function projectEdges(input: ProjectionInput): FlowEdge[] {
  const { doc } = input
  const positions = new Map(layoutOf(doc, input.pageId).nodes.map(p => [p.nodeId, p]))
  const names = new Map(doc.nodes.map(n => [n.id, n.name]))
  // Like node statuses, edge problems wait for a report on the current document, so an edit
  // never shows the previous report's markers on a changed graph.
  const { edges: issuesByEdge } = summarizeIssues(input.validated ? input.issues : [])
  const avoid = chipBlocks(doc, input.annotations, input.pageId)
  // Only connections whose two ends are both on the page are drawn there.
  return doc.edges.filter(edge => positions.has(edge.source.nodeId) && positions.has(edge.target.nodeId)).map((edge: Edge) => {
    const source = positions.get(edge.source.nodeId)!
    const target = positions.get(edge.target.nodeId)!
    const issues = issuesByEdge.get(edge.id)
    const label = EDGE_KIND_LABEL[edge.kind]
    return carry<FlowEdge>({
      id: edge.id,
      type: 'arch',
      source: edge.source.nodeId,
      target: edge.target.nodeId,
      ...edgeHandles(source, target),
      data: { kind: edge.kind, label, problem: issues?.errors ? 'error' : issues?.warnings ? 'warning' : null, chips: input.annotations?.edges.get(edge.id), ...(avoid.length > 0 ? { avoid } : {}) },
      // @xyflow/vue 2.1.0 writes `tabIndex` on the edge's SVG group, where attribute names are
      // case-sensitive, so the edge is not focusable. A lowercase tabindex makes it reachable.
      domAttributes: { tabindex: 0 },
      ariaLabel: (edge.kind === 'draft'
        ? `Draft connection from ${names.get(edge.source.nodeId)} to ${names.get(edge.target.nodeId)}${edge.spec.intent ? `: ${edge.spec.intent}` : ''}, meaning not chosen`
        : edge.kind === 'uses'
          ? `${names.get(edge.source.nodeId)} uses ${names.get(edge.target.nodeId)}${edge.spec.description ? `: ${edge.spec.description}` : ''}, not simulated`
          : `${label} connection from ${names.get(edge.source.nodeId)} to ${names.get(edge.target.nodeId)}`) + chipText(input.annotations?.edges.get(edge.id)),
    }, input.previousEdges.get(edge.id))
  })
}
