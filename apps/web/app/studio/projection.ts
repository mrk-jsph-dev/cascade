// Projects a page onto the canvas: one flow node per card, group and drawing, one flow edge per
// connection. Components are projected here; services and stages by their own modules, which load
// when a page first shows one. The canvas owns transient state (measured sizes, selection,
// in-progress drags); everything else is derived from the document on each change.
import type { Annotation, CascadeDocument, ColorToken, CustomIcon, Edge, LabelStyle, Node as ModelNode, NodeKind, ShapeStyle } from '@cascade/model'
import type { Edge as FlowEdgeBase, Node } from '@xyflow/vue'
import type { StatusKind } from '~/components/common/StatusBadge.vue'
import type { CatalogBundle } from '~/engine/catalog'
import type { ValidationIssue } from '~/engine/protocol'
import type { Component, InjectionKey, ShallowRef } from 'vue'
import { ANNOTATION_NODE_PREFIX, GROUP_NODE_PREFIX, parseCardId } from './cardIds'
import { CHIP_LINE, shortened } from './overlays'
import { defaultLayer, placesOn, placeOf, type Box } from './cards'
import { EDGE_KIND_LABEL, type ConnectionKind } from './connectionRules'
import { layoutOf, pageOf, sizeOf } from './documentEdits'
import { isDescribedKind, KIND_DEFINITION, KIND_LABEL, TONE_COLOR } from './kindCatalog'

/** set: a decided item. open: nobody has decided it yet. delegated: left to the coding agent. */
export type ChipTone = 'set' | 'open' | 'delegated'

/** A short note under a card or on a connection. */
export interface CanvasChip {
  key: string
  label: string
  tone: ChipTone
}

export interface ArchNodeData extends Record<string, unknown> {
  /** A cloud service and a pipeline stage bring their icon as `glyph`. */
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
  /** Review annotations shown under the card. */
  chips?: readonly CanvasChip[]
}

export interface GroupNodeData extends Record<string, unknown> {
  name: string
  /** How the frame and name are drawn, when not the default. */
  style?: ShapeStyle
  /** Name of the page the group links to, if any. */
  linkPageName?: string
  linkPageId?: string
}

/** A group, or the whole page, shown as one card. */
export interface ClosedGroupNodeData extends Record<string, unknown> {
  name: string
  subtitle: string
  color: ColorToken
  labelStyle?: LabelStyle
  /** What a review found inside. */
  note?: string
}

export interface AnnotationNodeData extends Record<string, unknown> {
  annotation: Annotation
  /** For an arrow, its points relative to the node's top left corner. */
  points?: ReadonlyArray<{ x: number, y: number }>
  linkPageName?: string
}

export interface ArchEdgeData extends Record<string, unknown> {
  /** `cloud` between services, `runs` from a component to the service it runs on, `wait` between pipeline stages. */
  kind: ConnectionKind | 'cloud' | 'runs' | 'wait'
  /** Empty for a cloud connection the user has not labelled, and between stages. */
  label: string
  /** Validation state, shown on the label. */
  problem: 'error' | 'warning' | null
  chips?: readonly CanvasChip[]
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
// 280 px wide, chips of one or more 16 px lines and 8 px around them, with 4 px between chips.
const CHIP_GAP = 8
const CHIP_COLUMN_WIDTH = 280
const CHIP_TEXT = 16
const CHIP_ROW = 12
// Half the size of a connection label pill, with a little clearance.
const LABEL_HALF_WIDTH = 40
const LABEL_HALF_HEIGHT = 12

/** Group frames lie behind everything else on the page; no item's own layer goes below -1000. */
const FRAME_LAYER = -1001

/** Where each annotated card's chips sit. */
export function chipBlocks(doc: CascadeDocument, annotations: CanvasAnnotations | undefined, pageId?: string): ChipBlock[] {
  if (!annotations) return []
  const page = pageOf(doc, pageId)
  const blocks: ChipBlock[] = []
  for (const [nodeId, chips] of annotations.nodes) {
    const card = parseCardId(nodeId)
    const position = card && placeOf(page, card)
    if (!position || chips.length === 0) continue
    const { width, height } = sizeOf(position)
    const center = position.x + width / 2
    const top = position.y + height + CHIP_GAP
    blocks.push({ left: center - CHIP_COLUMN_WIDTH / 2, top, right: center + CHIP_COLUMN_WIDTH / 2, bottom: top + chips.reduce((sum, { label }) => sum + CHIP_ROW + CHIP_TEXT * Math.ceil(label.length / CHIP_LINE), 0) })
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

/** Notes on cards and connections, by their canvas ids: open decisions during a review, or requirements. Never stored. */
export interface CanvasAnnotations {
  nodes: ReadonlyMap<string, readonly CanvasChip[]>
  edges: ReadonlyMap<string, readonly CanvasChip[]>
}

/** Set by the canvas to the id of the group whose name should open for editing. */
export const RENAME_GROUP: InjectionKey<ShallowRef<string | null>> = Symbol('rename-group')

/** Set by the canvas: shows a group as one card, or what is inside it. */
export const FOLD_GROUP: InjectionKey<(groupId: string, close: boolean) => void> = Symbol('fold-group')

/** Padding around an arrow's points inside its node, so its head and stroke are not clipped. */
export const ARROW_PADDING = 12

/** Fields of a flow node or edge the canvas maintains; carried over when the projection is rebuilt. */
export interface CanvasState {
  selected?: boolean
  measured?: { width?: number, height?: number }
}

export type ArchFlowNode = Node<ArchNodeData, 'arch'>
export type GroupFlowNode = Node<GroupNodeData, 'archGroup'>
export type ClosedGroupFlowNode = Node<ClosedGroupNodeData, 'closedGroup'>
export type AnnotationFlowNode = Node<AnnotationNodeData, 'annotation'>
export type FlowNode = ArchFlowNode | GroupFlowNode | ClosedGroupFlowNode | AnnotationFlowNode
export type FlowEdge = FlowEdgeBase<ArchEdgeData, 'arch'>

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/**
 * Second line of a card: the component's chosen technology when one is recorded (the label from
 * `choiceLabels`, choice id to label), else what it is.
 */
export function describedSubtitle(node: ModelNode, doc: CascadeDocument, choiceLabels?: ReadonlyMap<string, string>): string {
  const chosen = doc.design.technologies
    .filter(t => t.scope.level === 'component' && t.scope.targetId === node.id && t.choice !== undefined)
    .map(t => choiceLabels?.get(t.choice!))
    .find(label => label !== undefined)
  return chosen ?? kindName(node)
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

/** The finding a card shows during a review; a card without one says nothing. */
export function nodeStatus(summary: IssueSummary | undefined, validated: boolean): ArchNodeData['status'] {
  if (!validated) return null
  if (!summary || summary.errors + summary.warnings === 0) return null
  if (summary.errors > 0) return { kind: 'failed', label: plural(summary.errors, 'error') }
  return { kind: 'degraded', label: plural(summary.warnings, 'warning') }
}

/**
 * Chooses which sides an edge leaves and enters by: the source side that faces the target, and the
 * target side that faces the source, seen along the diagonal of the two boxes. The exported
 * diagram uses the same rule, on doubled centres, so both draw the same line.
 */
export function edgeHandles(source: Box, target: Box): { sourceHandle: string, targetHandle: string } {
  const dx = (2 * target.x + target.width) - (2 * source.x + source.width)
  const dy = (2 * target.y + target.height) - (2 * source.y + source.height)
  if (Math.abs(dx) * (source.height + target.height) >= Math.abs(dy) * (source.width + target.width)) {
    return dx >= 0 ? { sourceHandle: 'right', targetHandle: 'left' } : { sourceHandle: 'left', targetHandle: 'right' }
  }
  return dy >= 0 ? { sourceHandle: 'bottom', targetHandle: 'top' } : { sourceHandle: 'top', targetHandle: 'bottom' }
}

/** The boxes of a page's cards of one kind, by card id. */
export function boxesOf(input: ProjectionInput, kind: 'component' | 'service' | 'stage'): Map<string, Box> {
  return new Map(placesOn(pageOf(input.doc, input.pageId)).filter(p => p.kind === kind).map(p => [p.id, { x: p.x, y: p.y, ...sizeOf(p) }]))
}

export interface ProjectionInput {
  doc: CascadeDocument
  /** The page shown; only its components, connections between them and annotations are projected. */
  pageId?: string
  issues: readonly ValidationIssue[]
  /** False until the first report for this document arrives; statuses are hidden until then. */
  validated: boolean
  editable: boolean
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

function chipText(chips: readonly CanvasChip[] | undefined): string {
  return chips?.length ? `, ${chips.map(c => c.label).join(', ')}` : ''
}

/** The page's group frames and drawings. */
export function projectBackdrop(input: ProjectionInput): FlowNode[] {
  const { doc, editable } = input
  const layout = layoutOf(doc, input.pageId)
  const page = doc.pages.find(p => p.layout === layout)
  const pageNames = new Map(doc.pages.map(p => [p.id, p.name]))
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
      zIndex: FRAME_LAYER,
      ariaLabel: `Group ${group.name}`,
    }, input.previousNodes.get(id)))
  }

  for (const annotation of page?.annotations ?? []) result.push(projectAnnotation(annotation, editable, pageNames, input.previousNodes))
  return result
}

export function projectNodes(input: ProjectionInput): FlowNode[] {
  const { doc, editable } = input
  const positions = new Map(layoutOf(doc, input.pageId).nodes.map(p => [p.nodeId, p]))
  const { nodes: issuesByNode } = summarizeIssues(input.issues)
  const result: FlowNode[] = []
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
        subtitle: isDescribedKind(node.kind) ? describedSubtitle(node, doc, input.choiceLabels) : kindName(node),
        status,
        chips: input.annotations?.nodes.get(node.id),
      },
      // Declaring the size lets the flow lay out and show the node at once, including after the
      // projection is rebuilt, instead of hiding it until it is re-measured.
      ...sizeOf(position),
      zIndex: position.layer ?? 0,
      draggable: editable,
      connectable: editable,
      ariaLabel: `${node.name}, ${kindName(node)}${status ? `, ${status.label}` : ''}${chipText(input.annotations?.nodes.get(node.id))}`,
    }, input.previousNodes.get(node.id)))
  }
  return result
}

const SHAPE_NAME: Record<Annotation['shape'], string> = {
  rectangle: 'Box', ellipse: 'Oval', diamond: 'Diamond', text: 'Text', note: 'Note', arrow: 'Arrow', draw: 'Drawing',
}

/** A screen-reader name for an annotation: its shape and the start of its text. */
export function annotationLabel(annotation: Annotation): string {
  const text = annotation.text.replace(/\s+/g, ' ').trim()
  return text ? `${SHAPE_NAME[annotation.shape]}: ${shortened(text, 60)}` : SHAPE_NAME[annotation.shape]
}

/** The rectangle the points of an arrow or a pen line span, padded so its head and stroke are not clipped. */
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
  const zIndex = annotation.layer ?? defaultLayer({ kind: 'shape', shape: annotation.shape })
  if (annotation.shape === 'arrow' || annotation.shape === 'draw') {
    const points = annotation.points ?? []
    const box = arrowBox(points.length > 0 ? points : [{ x: 0, y: 0 }])
    return carry<AnnotationFlowNode>({
      id,
      type: 'annotation',
      position: { x: box.x, y: box.y },
      data: { annotation, points: points.map(p => ({ x: p.x - box.x, y: p.y - box.y })) },
      // The node's box only frames the line; only its stroke takes the pointer (see AnnotationNode).
      class: 'annotation-arrow',
      width: box.width,
      height: box.height,
      draggable: editable,
      connectable: false,
      zIndex,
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
    zIndex,
    ariaLabel: `${annotationLabel(annotation)}${linkPageName ? `, links to page ${linkPageName}` : ''}`,
  }, previous.get(id))
}

export function projectEdges(input: ProjectionInput): FlowEdge[] {
  const { doc } = input
  const positions = boxesOf(input, 'component')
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
          ? `${names.get(edge.source.nodeId)} uses ${names.get(edge.target.nodeId)}${edge.spec.description ? `: ${edge.spec.description}` : ''}`
          : `${label} connection from ${names.get(edge.source.nodeId)} to ${names.get(edge.target.nodeId)}`) + chipText(input.annotations?.edges.get(edge.id)),
    }, input.previousEdges.get(edge.id))
  })
}
