<script setup lang="ts">
import { provideEdgeLabelLayout } from '~/composables/useEdgeLabelLayout'
import { CANVAS_PHONE_QUERY } from '~/utils/canvasLayout'
import type { ArrowEnd } from '@cascade/model'
import {
  ConnectionMode, MarkerType, MiniMap, VueFlow,
  type Connection, type ConnectEndEvent, type EdgeReconnectEndEvent, type EdgeReconnectEvent, type NodeMouseEvent, type NodeDragEvent, type SelectionChangeEvent, type VueFlowInstance,
} from '@xyflow/vue'
import '@xyflow/vue/style.css'
import { useElementSize, useEventListener, useMediaQuery } from '@vueuse/core'
import { useMotionPreference } from '~/composables/useMotionPreference'
import { computed, defineAsyncComponent, markRaw, nextTick, provide, shallowRef, useTemplateRef, watch } from 'vue'
import { Cable, Copy, Cpu, Group, ListChecks, PanelRight, Pencil, Trash2 } from '@lucide/vue'
import type { Command } from '~/studio/commands'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { shortcut } from '~/shell/shortcutCatalog'
import { formatKeys, isApplePlatform } from '~/composables/useShortcuts'
import { EMPTY_SELECTION, useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { componentAdapter, type CanvasAdapter, type ConnectResult, type PlacedCard } from '~/studio/canvasAdapter'
import { nextFreePosition } from '~/studio/commands'
import { addAnnotation, EDIT_ANNOTATION, moveAnnotations, moveArrowEnd, type ArrowSide, type DrawTool } from '~/studio/pageCommands'
import { CONNECT_STATE, type ConnectPreview } from '~/studio/connectionIntent'
import { technologyUnavailableReason, type SelectionAction } from '~/studio/actionBar'
import { findNode, layoutOf, NODE_HEIGHT, NODE_WIDTH } from '~/studio/documentEdits'
import { areaOfPage } from '~/studio/areaReview'
import { revealOffset, type PaneInsets } from '~/studio/reveal'
import { undoBrowserScroll } from '~/studio/browserScroll'
import { routePoints, targetBox, type TargetBox } from '~/studio/arrowRouting'
import { useCatalog, useChoiceLabels } from '~/composables/useCatalog'
import { ANNOTATION_NODE_PREFIX, arrowBox, GROUP_NODE_PREFIX, RENAME_GROUP, isComponentNodeId, type CanvasAnnotations, type CanvasState, type FlowEdge, type FlowNode } from '~/studio/projection'
import ArchEdge from './ArchEdge.vue'
import ArchNode from './ArchNode.vue'
import BoundaryNode from './BoundaryNode.vue'
import GroupNode from './GroupNode.vue'
// The welcome card shows only on an empty canvas, so its code loads on first use and stays out of
// the Design route's initial JavaScript.
const CanvasWelcome = defineAsyncComponent(() => import('./CanvasWelcome.vue'))
// The component search opens on `/`, a double-click or a connection released on empty canvas.
const ComponentSearchPopover = lazyDialog('Component search', () => import('./ComponentSearchPopover.vue'))
const CanvasNameField = defineAsyncComponent(() => import('./CanvasNameField.vue'))
// Shapes and notes, with their resize handles, load when a page first shows one.
const AnnotationNode = defineAsyncComponent(() => import('./AnnotationNode.vue'))

/**
 * The editable canvas of a page: a projection of the document (see studio/projection.ts). What its
 * cards are, and the commands that change them, come from the page's adapter (see canvasAdapter.ts):
 * an architecture page holds components, a cloud page cloud services, a pipeline page stages.
 * The flow keeps only transient state (sizes, selection, positions mid-drag); every change to the
 * architecture is a command applied through the studio's store, after which the projection is
 * rebuilt from the new document.
 */
const zoom = defineModel<number>('zoom', { default: 1 })
/** Connect mode: tap a source, then a target. Dragging and selecting are off meanwhile. */
const connectMode = defineModel<boolean>('connectMode', { default: false })
/** The drawing tool chosen in the tool island, if any; it returns to Select after one drawing. */
const drawTool = defineModel<DrawTool | null>('drawTool', { default: null })
const props = withDefaults(defineProps<{ minimap?: boolean, showIssues?: boolean, panMode?: boolean, annotations?: CanvasAnnotations, adapter?: CanvasAdapter }>(), { minimap: false, showIssues: false, annotations: undefined, adapter: () => componentAdapter })
const emit = defineEmits<{
  announce: [message: string]
  rename: []
  /** A component's context menu requests; the page owns the panels and commands they open. */
  action: [action: SelectionAction, event?: MouseEvent]
  /** The context menu's Details: the page opens the sidebar's Details tab. */
  details: []
  /** The selection hint's Group button. */
  group: []
}>()

const studio = useStudioContext()
const doc = useStudioDocument()

const nodeTypes = { arch: markRaw(ArchNode), archGroup: markRaw(GroupNode), archBoundary: markRaw(BoundaryNode), annotation: markRaw(AnnotationNode) }
/** The page shown; every placement and move acts on its layout. */
const pageId = computed(() => studio.pageId.value)
const adapter = computed(() => props.adapter)
/** Why no card can be added on this page (a planning page), if so. */
const addReason = computed(() => adapter.value.addReason?.(studio.page.value))
/** The cards of the page shown, at their places in the document. */
const placedCards = () => adapter.value.placed(studio.page.value)
const nameOf = (id: string) => adapter.value.nameOf(doc.value, id)
const selectedCards = () => adapter.value.selected(studio.selection.value).cards
const selectCard = (id: string) => studio.select(adapter.value.selection([id], []))
const selectEdge = (id: string) => studio.select(adapter.value.selection([], [id]))
const editAnnotation = shallowRef<string | null>(null)
provide(EDIT_ANNOTATION, editAnnotation)
provideEdgeLabelLayout()
const renameGroupId = shallowRef<string | null>(null)
provide(RENAME_GROUP, renameGroupId)
/** Opens a group's name for editing on its frame. */
function requestGroupRename(groupId: string): void {
  renameGroupId.value = groupId
}
const edgeTypes = { arch: markRaw(ArchEdge) }

const flowNodes = shallowRef<FlowNode[]>([])
const flowEdges = shallowRef<FlowEdge[]>([])
const freeDrag = shallowRef(false)
const guides = shallowRef<{ x?: number, y?: number }>({})

useEventListener(globalThis.window, 'keydown', (event) => {
  if (event.key === 'Alt') {
    freeDrag.value = true
    guides.value = {}
  }
})
useEventListener(globalThis.window, 'keyup', (event) => {
  if (event.key === 'Alt') freeDrag.value = false
})
useEventListener(globalThis.window, 'blur', () => {
  freeDrag.value = false
  guides.value = {}
})
let flow: VueFlowInstance | null = null
let reconnecting = false

const canvasState = <T extends CanvasState & { id: string }>(items: readonly T[]) => new Map(items.map(i => [i.id, i as CanvasState]))

// Described components show their chosen technology on the card, by its catalog label.
const choiceLabels = useChoiceLabels()
// Cloud services take their names, icons and colors from the catalog.
const { catalog } = useCatalog()

function rebuild(): void {
  const input = {
    doc: doc.value,
    pageId: pageId.value,
    issues: props.showIssues ? (studio.validation.report.value?.issues ?? []).filter(issue => issue.area === areaOfPage(doc.value, studio.page.value?.kind)) : [],
    validated: props.showIssues && studio.validation.validated.value === doc.value,
    compact: true,
    choiceLabels: choiceLabels.value,
    catalog: catalog.value,
    annotations: props.annotations,
    editable: studio.editable.value,
    previousNodes: canvasState(flowNodes.value),
    previousEdges: canvasState(flowEdges.value),
  }
  const projected = adapter.value.project(input)
  flowNodes.value = projected.nodes
  flowEdges.value = projected.edges.map(edge => ({ ...edge, markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 } }))
  applySelection()
}

/** Mirrors the studio's selection onto the flow's `selected` flags. */
function applySelection(): void {
  const selection = studio.selection.value
  const chosen = adapter.value.selected(selection)
  const nodes = new Set([
    ...chosen.cards,
    ...(selection.groupId ? [`${GROUP_NODE_PREFIX}${selection.groupId}`] : []),
    ...(selection.annotationIds ?? []).map(id => `${ANNOTATION_NODE_PREFIX}${id}`),
  ])
  const edges = new Set(chosen.edges)
  if (flowNodes.value.some(n => !!n.selected !== nodes.has(n.id))) {
    flowNodes.value = flowNodes.value.map(n => (!!n.selected === nodes.has(n.id) ? n : { ...n, selected: nodes.has(n.id) }))
  }
  if (flowEdges.value.some(e => !!e.selected !== edges.has(e.id))) {
    flowEdges.value = flowEdges.value.map(e => (!!e.selected === edges.has(e.id) ? e : { ...e, selected: edges.has(e.id) }))
  }
}

watch([doc, pageId, studio.editable, () => props.showIssues, () => props.annotations, choiceLabels, adapter], rebuild, { immediate: true })

// A rebuild replaces every node object, and a press already in progress on a replaced node is lost:
// its click never selects. Validation results arrive from the worker at any moment after an edit,
// so one that lands while a pointer is down on the canvas is drawn once the pointer is released
// (see the press listeners below).
let pointerPressed = false
let rebuildOnRelease = false
watch(studio.validation.report, () => {
  if (pointerPressed) rebuildOnRelease = true
  else rebuild()
})
watch(studio.selection, applySelection)

function onSelectionChange({ nodes, edges }: SelectionChangeEvent): void {
  const groups = nodes.filter(n => n.id.startsWith(GROUP_NODE_PREFIX))
  const annotationIds = nodes.filter(n => n.id.startsWith(ANNOTATION_NODE_PREFIX)).map(n => n.id.slice(ANNOTATION_NODE_PREFIX.length))
  const cards = nodes.filter(n => isComponentNodeId(n.id)).map(n => n.id)
  const edgeIds = edges.map(e => e.id)
  const next = {
    ...adapter.value.selection(cards, edgeIds),
    groupId: groups.length === 1 && nodes.length === 1 ? groups[0]!.id.slice(GROUP_NODE_PREFIX.length) : undefined,
    ...(annotationIds.length > 0 ? { annotationIds } : {}),
  }
  const current = studio.selection.value
  const shown = adapter.value.selected(current)
  const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every(id => b.includes(id))
  const same = next.groupId === current.groupId && sameList(cards, shown.cards) && sameList(edgeIds, shown.edges)
    && sameList(next.annotationIds ?? [], current.annotationIds ?? [])
  if (cards.length < 2) groupHint.value = false
  if (!same) studio.select(cards.length || edgeIds.length || next.groupId || annotationIds.length ? next : EMPTY_SELECTION)
}

/** Double-click on a connection selects it and opens its popover; a draft opens at its purpose. */
async function onEdgeDoubleClick({ edge }: { edge: { id: string } }): Promise<void> {
  if (props.panMode || connectMode.value) return
  selectEdge(edge.id)
  await nextTick()
  const anchor = root.value?.querySelector<HTMLElement>('[data-edit-connection]')
  if (anchor) studio.connectionEditor.value = { edgeId: edge.id, anchor, focusIntent: true }
}

/**
 * The component whose name is being edited on its card, and where its name sits in the pane.
 * Below half zoom the card text is too small to edit in place, so `startRename` refuses and the
 * caller uses the inspector's Name field instead.
 */
const renaming = shallowRef<{ nodeId: string, name: string, box: { x: number, y: number, width: number, height: number } } | null>(null)

function startRename(nodeId: string): boolean {
  if (!studio.editable.value || !flow || flow.getViewport().zoom < 0.5) return false
  const name = nameOf(nodeId)
  const label = root.value?.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(nodeId)}"] [data-node-name]`)
  const pane = root.value?.getBoundingClientRect()
  if (name === undefined || !label || !pane) return false
  const rect = label.getBoundingClientRect()
  const card = label.closest<HTMLElement>('.arch-node')!.getBoundingClientRect()
  renaming.value = {
    nodeId,
    name,
    box: { x: rect.left - pane.left - 8, y: rect.top - pane.top - 4, width: card.right - rect.left, height: rect.height + 8 },
  }
  return true
}

function onRename(name: string): void {
  const edit = renaming.value
  if (!edit) return
  if (studio.execute(adapter.value.rename(edit.nodeId, name))) emit('announce', `Renamed to ${name}.`)
}

async function endRename(): Promise<void> {
  const nodeId = renaming.value?.nodeId
  renaming.value = null
  await nextTick()
  if (nodeId) root.value?.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(nodeId)}"]`)?.focus()
}

function onNodeDoubleClick({ node }: NodeMouseEvent): void {
  if (!studio.editable.value || !isComponentNodeId(node.id)) return
  selectCard(node.id)
  emit('rename')
}

/**
 * While components or shapes are dragged, the arrows attached to them follow live: each is routed
 * against a copy of the page with the dragged items at their current positions, and only its flow
 * node changes. The document itself changes once, when the drag ends (and routes the same way).
 */
function followAttachedArrows(nodes: readonly FlowNode[]): void {
  const page = studio.page.value
  if (!flow || !page) return
  const moving = new Map(nodes.map(n => [n.id, n.position]))
  const livePage = {
    ...page,
    layout: {
      ...page.layout,
      nodes: page.layout.nodes.map(p => (moving.has(p.nodeId) ? { ...p, ...moving.get(p.nodeId)! } : p)),
      ...(page.layout.services ? { services: page.layout.services.map(p => (moving.has(p.serviceId) ? { ...p, ...moving.get(p.serviceId)! } : p)) } : {}),
      ...(page.layout.stages ? { stages: page.layout.stages.map(p => (moving.has(p.stageId) ? { ...p, ...moving.get(p.stageId)! } : p)) } : {}),
    },
    annotations: page.annotations.map((a) => {
      const at = moving.get(`${ANNOTATION_NODE_PREFIX}${a.id}`)
      return at && a.shape !== 'arrow' ? { ...a, x: Math.round(at.x), y: Math.round(at.y) } : a
    }),
  }
  const isMoving = (end: ArrowEnd | undefined) => !!end && moving.has(end.kind !== 'shape' ? end.id : `${ANNOTATION_NODE_PREFIX}${end.id}`)
  for (const arrow of page.annotations) {
    if (arrow.shape !== 'arrow' || moving.has(`${ANNOTATION_NODE_PREFIX}${arrow.id}`)) continue
    if (!isMoving(arrow.start) && !isMoving(arrow.end)) continue
    const points = routePoints(arrow.points ?? [], arrow.start && targetBox(livePage, arrow.start), arrow.end && targetBox(livePage, arrow.end))
    const box = arrowBox(points)
    const id = `${ANNOTATION_NODE_PREFIX}${arrow.id}`
    const current = flow.getNode(id)
    if (!current) continue
    flow.updateNode(id, { position: { x: box.x, y: box.y }, data: { ...current.data, points: points.map(p => ({ x: p.x - box.x, y: p.y - box.y })) } })
  }
}

/**
 * A dragged group frame carries its members: their flow nodes move by the frame's offset while
 * dragging, and moveGroup commits the same offset on release. Returns the members' live nodes.
 */
function followGroupMembers(nodes: readonly FlowNode[]): FlowNode[] {
  const page = studio.page.value
  if (!flow || !page) return []
  const carried: FlowNode[] = []
  for (const frame of nodes.filter(n => n.id.startsWith(GROUP_NODE_PREFIX))) {
    const groupId = frame.id.slice(GROUP_NODE_PREFIX.length)
    const bounds = page.layout.groups.find(g => g.groupId === groupId)
    if (!bounds) continue
    const dx = frame.position.x - bounds.x
    const dy = frame.position.y - bounds.y
    const members = new Set(adapter.value.members(doc.value, groupId))
    for (const placed of placedCards().filter(p => members.has(p.id))) {
      const position = { x: placed.x + dx, y: placed.y + dy }
      flow.updateNode(placed.id, { position })
      const node = flow.getNode(placed.id)
      if (node) carried.push({ ...node, position } as FlowNode)
    }
  }
  return carried
}

/**
 * Groups whose frame is not being dragged but whose every member on this page is (a select-all or
 * a box selection holds the members, not the frame), with the members' offset from their place in
 * the document. Such a group moves as a whole, frame included, instead of its members leaving it.
 * A group with one member on the page is carried only when the drag also holds something outside
 * it: dragging that member alone is how it is pulled out of its frame or into another.
 */
function carriedGroups(nodes: readonly FlowNode[]): Array<{ groupId: string, dx: number, dy: number }> {
  const page = studio.page.value
  if (!page) return []
  const dragged = new Map(nodes.map(n => [n.id, n]))
  const result: Array<{ groupId: string, dx: number, dy: number }> = []
  for (const bounds of page.layout.groups) {
    if (dragged.has(`${GROUP_NODE_PREFIX}${bounds.groupId}`)) continue
    const members = new Set(adapter.value.members(doc.value, bounds.groupId))
    const placed = placedCards().filter(p => members.has(p.id))
    if (placed.length === 0 || !placed.every(p => dragged.has(p.id))) continue
    if (placed.length === 1 && dragged.size === 1) continue
    const first = placed[0]!
    const node = dragged.get(first.id)!
    result.push({ groupId: bounds.groupId, dx: Math.round(node.position.x - first.x), dy: Math.round(node.position.y - first.y) })
  }
  return result
}

function onNodeDrag({ node, nodes }: NodeDragEvent): void {
  const page = studio.page.value
  if (flow && page) {
    for (const { groupId, dx, dy } of carriedGroups(nodes as FlowNode[])) {
      const bounds = page.layout.groups.find(g => g.groupId === groupId)!
      flow.updateNode(`${GROUP_NODE_PREFIX}${groupId}`, { position: { x: bounds.x + dx, y: bounds.y + dy } })
    }
  }
  const carried = followGroupMembers(nodes as FlowNode[])
  followAttachedArrows([...(nodes as FlowNode[]), ...carried])
  if (freeDrag.value || !flow) return
  const moving = new Set(nodes.map(item => item.id))
  const viewport = flow.getViewport()
  const tolerance = 6 / viewport.zoom
  let snapX: number | undefined
  let snapY: number | undefined
  if (!isComponentNodeId(node.id)) return
  for (const position of placedCards()) {
    if (moving.has(position.id)) continue
    if (Math.abs(node.position.x - position.x) <= tolerance) snapX ??= position.x
    if (Math.abs(node.position.y - position.y) <= tolerance) snapY ??= position.y
    if (snapX !== undefined && snapY !== undefined) break
  }
  guides.value = {
    x: snapX === undefined ? undefined : snapX * viewport.zoom + viewport.x,
    y: snapY === undefined ? undefined : snapY * viewport.zoom + viewport.y,
  }
}

const draggingNode = shallowRef(false)

/** Where an annotation's node sits in the document, to turn a drag into an offset. */
function annotationOrigin(id: string): { x: number, y: number } | undefined {
  const annotation = studio.page.value?.annotations.find(a => a.id === id)
  if (!annotation) return undefined
  if (annotation.shape === 'arrow') return arrowBox(annotation.points?.length ? annotation.points : [{ x: 0, y: 0 }])
  return { x: annotation.x ?? 0, y: annotation.y ?? 0 }
}

/**
 * Ends a drag: components move (joining or leaving groups by where they land) and annotations move
 * by the same offset, all in one undo step.
 */
function onDragStop({ nodes }: NodeDragEvent): void {
  draggingNode.value = false
  guides.value = {}
  // Members of a dragged group move with it (moveGroup), not on their own as well; so do the
  // members of a group that moved whole without its frame being dragged.
  const draggedGroups = new Set(nodes.filter(n => n.id.startsWith(GROUP_NODE_PREFIX)).map(n => n.id.slice(GROUP_NODE_PREFIX.length)))
  const wholeGroups = carriedGroups(nodes as FlowNode[])
  for (const { groupId } of wholeGroups) draggedGroups.add(groupId)
  const moved = nodes
    .filter(n => isComponentNodeId(n.id) && !draggedGroups.has(adapter.value.groupOf(doc.value, n.id) ?? ''))
    .map((n): PlacedCard => ({ id: n.id, x: n.position.x, y: n.position.y }))
  const shifted = nodes.filter(n => n.id.startsWith(ANNOTATION_NODE_PREFIX)).flatMap((n) => {
    const id = n.id.slice(ANNOTATION_NODE_PREFIX.length)
    const origin = annotationOrigin(id)
    return origin ? [{ id, dx: Math.round(n.position.x - origin.x), dy: Math.round(n.position.y - origin.y) }] : []
  })
  const page = pageId.value
  if (!page) return
  const commands: Command[] = []
  for (const frame of nodes.filter(n => n.id.startsWith(GROUP_NODE_PREFIX))) {
    const groupId = frame.id.slice(GROUP_NODE_PREFIX.length)
    const bounds = studio.page.value?.layout.groups.find(g => g.groupId === groupId)
    if (bounds) commands.push(adapter.value.moveGroup(groupId, Math.round(frame.position.x - bounds.x), Math.round(frame.position.y - bounds.y), page))
  }
  for (const { groupId, dx, dy } of wholeGroups) commands.push(adapter.value.moveGroup(groupId, dx, dy, page))
  if (moved.length > 0) commands.push(adapter.value.drag(moved, page))
  // Arrows attached to anything that moved travel with it rather than being offset a second time.
  const movedNodeIds = new Set([
    ...moved.map(m => m.id),
    ...[...draggedGroups].flatMap(groupId => adapter.value.members(doc.value, groupId)),
  ])
  if (shifted.length > 0) commands.push(moveAnnotations(page, shifted, movedNodeIds))
  if (commands.length === 1) studio.execute(commands[0]!)
  else if (commands.length > 1) {
    studio.execute({ label: `Move ${nodes.length} items`, apply: d => commands.reduce((acc, command) => command.apply(acc), d) })
  }
}

// The flow also calls this for every edge it is given, not only for connections being drawn.
// Projected edges come from the document, which the store has already validated, and they are
// the only ones with an id; checking them would reject each one as a duplicate of itself.
// While a new connection is drawn, only the direction as drawn snaps to a handle; a reversed or
// draft drop is resolved when the pointer is released (onConnectEnd).
const isValidConnection = (connection: Connection | { id?: string, source: string, target: string }) =>
  ('id' in connection && connection.id !== undefined) || (studio.editable.value && (reconnecting || adapter.value.canConnect(doc.value, connection.source, connection.target)))

/** Targets highlighted while a connection is drawn, or once Connect mode has a source. */
const preview = shallowRef<ConnectPreview | null>(null)
const connectSource = shallowRef<string | null>(null)
provide(CONNECT_STATE, { preview, sourceId: connectSource })

let dragging = false
// Releasing a cancelled drag over another element produces a click on their common ancestor, which
// the flow treats as a pane click and clears the selection; that one click is swallowed.
let swallowClick = false
// Set by Escape during a drag. The flow keeps its pointer listeners until the pointer is released
// or next moves, and may still report a connection; every drag callback ignores it until the drag ends.
let cancelled = false

function onConnectStart({ nodeId }: { nodeId: string | null }): void {
  if (reconnecting || !nodeId || !studio.editable.value) return
  dragging = true
  cancelled = false
  preview.value = adapter.value.preview(doc.value, nodeId)
}

function onConnect(connection: Connection): void {
  if (cancelled) return
  apply(adapter.value.connect(doc.value, connection.source, connection.target))
}

/**
 * Applies a resolved new connection: connects (possibly flipped), creates or selects a draft, or
 * explains a refusal. Every change is one undoable command, and each outcome is announced.
 */
function apply(outcome: ConnectResult): boolean {
  if (!studio.editable.value) return false
  switch (outcome.action) {
    case 'none':
      return false
    case 'refuse':
      toast.error(outcome.reason)
      emit('announce', outcome.reason)
      return false
    case 'select':
      selectEdge(outcome.edgeId)
      toast(outcome.message)
      emit('announce', outcome.message)
      return true
    case 'connect':
      if (!studio.execute(outcome.command)) return false
      selectEdge(outcome.edgeId)
      if (outcome.notify) toast(outcome.message)
      emit('announce', outcome.message)
      return true
  }
}

/**
 * Finishes a connection dropped on a component. The flow itself connects only when the pointer is
 * released over a handle and the drawn direction is allowed; a drop on the rest of a card, or one
 * the matrix allows only the other way round, is resolved here from the element under the pointer.
 */
function onConnectEnd({ event, connectionState }: ConnectEndEvent): void {
  // A reconnect ends in onReconnectEnd, which the flow calls after this.
  if (reconnecting) return
  const wasCancelled = cancelled
  dragging = false
  cancelled = false
  if (!connectMode.value) preview.value = null
  if (wasCancelled || connectionState.isValid === true || !connectionState.fromNode) return
  const targetId = droppedComponent(event, connectionState.toNode?.id)
  if (!targetId) {
    // Released on empty canvas: the component search opens there to create and connect.
    const point = 'changedTouches' in event ? event.changedTouches[0] : event
    if (point && studio.editable.value) openSearch({ clientX: point.clientX, clientY: point.clientY }, connectionState.fromNode.id)
    return
  }
  if (!isComponentNodeId(targetId)) return
  apply(adapter.value.connect(doc.value, connectionState.fromNode.id, targetId))
}

/**
 * Escape: cancels a connection being drawn (keeping the selection), or else leaves Connect mode.
 * Returns whether there was anything to cancel.
 */
function cancelPending(): boolean {
  if (dragging) {
    cancelled = true
    dragging = false
    swallowClick = true
    // The click, if any, follows the release in the same task; a release whose click lands
    // outside the canvas must not leave the next click inside it swallowed.
    globalThis.window.addEventListener('pointerup', () => setTimeout(() => {
      swallowClick = false
    }), { capture: true, once: true })
    preview.value = null
    flow?.cancelConnection()
    emit('announce', 'Connection cancelled.')
    return true
  }
  if (connectMode.value) {
    connectMode.value = false
    return true
  }
  if (armed.value) {
    armed.value = null
    emit('announce', 'Placement cancelled.')
    return true
  }
  if (drawing.value || boxSelect.value || endDrag.value) {
    drawing.value = null
    boxSelect.value = null
    if (endDrag.value) {
      endDrag.value = null
      rebuild()
    }
    return true
  }
  if (drawTool.value) {
    drawTool.value = null
    emit('announce', 'Drawing cancelled.')
    return true
  }
  return false
}

/**
 * Placement armed by a kind key: a ghost card follows the pointer over the canvas, and the next
 * primary click places the component there. The click is taken in the capture phase, before the
 * flow sees it, so it neither starts a selection box nor selects what is under it; the click event
 * that follows is swallowed for the same reason.
 */
const armed = shallowRef<string | null>(null)

/**
 * The tool in use, for the pointer it shows over the canvas: a drawing tool's name, `place` while
 * a component kind is armed, `connect`, `pan`, or `select`.
 */
const canvasTool = computed(() => drawTool.value ?? (armed.value ? 'place' : connectMode.value ? 'connect' : props.panMode ? 'pan' : 'select'))
/** The pointer over the pane, in pane pixels, while placement is armed. */
const ghost = shallowRef<{ x: number, y: number } | null>(null)

function arm(kind: string): void {
  armed.value = kind
  emit('announce', `Placing ${adapter.value.addLabel(kind)}. ${adapter.value.placeHint ? `To place it, ${adapter.value.placeHint}` : 'Click where it goes, or press Enter to place it in the centre of the view. Escape cancels.'}`)
}

/** Places the armed component centred on a pane point, on the 10 px grid and clear of other cards. */
function placeAt(clientX: number, clientY: number): void {
  const kind = armed.value
  if (!kind || !flow) return
  armed.value = null
  ghost.value = null
  const card = cardAt(clientX, clientY)
  if (card && addToCard(kind, card)) return
  const point = flow.screenToFlowPosition({ x: clientX, y: clientY })
  const snap = (value: number) => Math.round(value / 10) * 10
  add(kind, nextFreePosition(doc.value, { x: snap(point.x - NODE_WIDTH / 2), y: snap(point.y - NODE_HEIGHT / 2) }, undefined, pageId.value))
}

/** The card at a point of the window, seen through nothing that covers it. */
function cardAt(clientX: number, clientY: number): string | undefined {
  const id = globalThis.document.elementFromPoint(clientX, clientY)?.closest('.vue-flow__node')?.getAttribute('data-id')
  return id && isComponentNodeId(id) ? id : undefined
}

/** Adds a palette value to a card that takes it, and selects the card. False when it makes a card of its own. */
function addToCard(value: string, cardId: string): boolean {
  const into = adapter.value.addTo?.(value, cardId, doc.value)
  if (!into) return false
  if (studio.execute(into.command)) {
    selectCard(cardId)
    emit('announce', into.message)
  }
  return true
}

function focusCard(id: string | undefined): void {
  if (id) root.value?.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(id)}"]`)?.focus()
}

/** Keyboard path: places the armed component in the visible area and focuses its card. */
async function placeArmed(): Promise<void> {
  const kind = armed.value
  if (!kind) return
  armed.value = null
  ghost.value = null
  if (!add(kind)) return
  await nextTick()
  focusCard(selectedCards()[0])
}

/**
 * The component search, open at a pane point. `source` makes it the create-and-connect search for
 * a connection released there. Focus returns to what had it when the search closes without a
 * choice; a choice selects the new component instead. Opened by its key while one card is selected,
 * it also adds to that card (`into`) what the card can take.
 */
const search = shallowRef<{ x: number, y: number, clientX: number, clientY: number, source?: string, into?: string, opener: Element | null } | null>(null)
/** The last pointer position over the canvas, so `/` can open the search under the pointer. */
let lastPointer: { clientX: number, clientY: number } | null = null

function openSearch(at?: { clientX: number, clientY: number }, source?: string): void {
  const rect = root.value?.getBoundingClientRect()
  if (!rect || !studio.editable.value) return
  if (addReason.value) {
    toast(addReason.value)
    emit('announce', addReason.value)
    return
  }
  armed.value = null
  const [only, ...others] = selectedCards()
  const into = !at && adapter.value.addTo && others.length === 0 ? only : undefined
  const point = at ?? lastPointer ?? { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
  search.value = { x: point.clientX - rect.left, y: point.clientY - rect.top, clientX: point.clientX, clientY: point.clientY, source, into, opener: globalThis.document.activeElement }
}

function closeSearch(): void {
  const opener = search.value?.opener
  search.value = null
  if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
}

/** Places the chosen kind centred on the search point, and connects it when the search has a source. */
async function chooseFromSearch(kind: string): Promise<void> {
  const open = search.value
  const page = studio.page.value
  if (!open || !flow || !page) return
  search.value = null
  if (open.into && addToCard(kind, open.into)) {
    await nextTick()
    focusCard(open.into)
    return
  }
  const point = flow.screenToFlowPosition({ x: open.clientX, y: open.clientY })
  const snap = (value: number) => Math.round(value / 10) * 10
  const position = nextFreePosition(doc.value, { x: snap(point.x - NODE_WIDTH / 2), y: snap(point.y - NODE_HEIGHT / 2) }, undefined, pageId.value)
  if (!open.source) {
    add(kind, position)
  }
  else {
    const before = doc.value
    const { command, id, announce } = await adapter.value.addConnected(kind, position, open.source, page)
    // A refused command (its source was deleted while the code loaded) is reported by execute;
    // focus goes back to where the search was opened from, as when it is closed.
    if (!studio.execute(command)) {
      if (open.opener instanceof HTMLElement && open.opener.isConnected) open.opener.focus()
      return
    }
    selectCard(id)
    reveal(position)
    emit('announce', announce(before, doc.value))
  }
  await nextTick()
  focusCard(selectedCards()[0])
}

/** Shows an existing component (from another page) at the search point, and selects it. */
async function chooseExisting(nodeId: string): Promise<void> {
  const open = search.value
  const page = studio.page.value
  if (!open || !flow || !page) return
  search.value = null
  const point = flow.screenToFlowPosition({ x: open.clientX, y: open.clientY })
  const snap = (value: number) => Math.round(value / 10) * 10
  const position = nextFreePosition(doc.value, { x: snap(point.x - NODE_WIDTH / 2), y: snap(point.y - NODE_HEIGHT / 2) }, undefined, page.id)
  const { command, message } = adapter.value.show(nodeId, position, page)
  if (!studio.execute(command)) return
  selectCard(nodeId)
  reveal(position)
  emit('announce', `Added ${nameOf(nodeId) ?? `the ${adapter.value.noun}`} to this page. ${message}`)
  await nextTick()
  focusCard(nodeId)
}

const ghostStyle = computed(() => {
  if (!ghost.value) return undefined
  const scale = viewport.value.zoom
  return {
    width: `${NODE_WIDTH * scale}px`,
    height: `${NODE_HEIGHT * scale}px`,
    transform: `translate(${Math.round(ghost.value.x - (NODE_WIDTH * scale) / 2)}px, ${Math.round(ghost.value.y - (NODE_HEIGHT * scale) / 2)}px)`,
  }
})

watch(connectMode, (on) => {
  connectSource.value = null
  preview.value = null
  if (!on) {
    emit('announce', 'Connect mode off.')
    return
  }
  const selected = selectedCards()
  if (selected.length === 1 && studio.editable.value) chooseSource(selected[0]!)
  else emit('announce', `Connect mode. Tap the ${adapter.value.noun} to connect from.`)
})

function chooseSource(nodeId: string): void {
  connectSource.value = nodeId
  preview.value = adapter.value.preview(doc.value, nodeId)
  const name = nameOf(nodeId) ?? `the ${adapter.value.noun}`
  emit('announce', `Connecting from ${name}. Tap the ${adapter.value.noun} to connect it to.`)
}

function clearSource(): void {
  if (connectSource.value === null) return
  connectSource.value = null
  preview.value = null
  emit('announce', `Source cleared. Tap the ${adapter.value.noun} to connect from.`)
}

/** Connect mode: the first tap picks the source, the second the target; tapping the source again clears it. */
function onNodeClick({ node }: NodeMouseEvent): void {
  if (!connectMode.value || !studio.editable.value || !isComponentNodeId(node.id)) return
  const source = connectSource.value
  if (source === null) {
    chooseSource(node.id)
    return
  }
  if (source === node.id) {
    clearSource()
    return
  }
  if (apply(adapter.value.connect(doc.value, source, node.id))) {
    connectSource.value = null
    preview.value = null
  }
}

function onPaneClick(): void {
  if (connectMode.value) clearSource()
}

// A locked or read-only tab cannot connect, so Connect mode ends with editing.
watch(studio.editable, (editable) => {
  if (!editable) connectMode.value = false
})

function droppedComponent(event: ConnectEndEvent['event'], snappedId?: string): string | undefined {
  if (snappedId) return snappedId
  const point = 'changedTouches' in event ? event.changedTouches[0] : event
  const element = point ? document.elementFromPoint(point.clientX, point.clientY) : null
  return element?.closest('.vue-flow__node')?.getAttribute('data-id') ?? undefined
}

function moveEndpoint(edgeId: string, sourceId: string, targetId: string): void {
  if (studio.execute(adapter.value.reconnect(edgeId, sourceId, targetId))) emit('announce', 'Reconnected.')
}

function onReconnect({ edge, connection }: EdgeReconnectEvent): void {
  if (cancelled) return
  moveEndpoint(edge.id, connection.source, connection.target)
}

// The flow reports connectStart before reconnectStart, so onConnectStart has already shown the
// new-connection preview; a reconnect keeps its kind and has different targets, so it is cleared.
function onReconnectStart(): void {
  reconnecting = true
  dragging = true
  cancelled = false
  preview.value = null
}

function onReconnectEnd({ edge, event, handleType, connectionState }: EdgeReconnectEndEvent): void {
  const wasCancelled = cancelled
  reconnecting = false
  dragging = false
  cancelled = false
  preview.value = null
  if (wasCancelled || connectionState.isValid) return
  const chosen = droppedComponent(event, connectionState.toNode?.id)
  if (!chosen || !isComponentNodeId(chosen)) return
  const fixedSource = handleType === 'source'
  moveEndpoint(edge.id, fixedSource ? edge.source : chosen, fixedSource ? chosen : edge.target)
}

function onDragOver(event: DragEvent): void {
  if (!studio.editable.value || !event.dataTransfer?.types.includes(adapter.value.dragType)) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
  const { cardDragType } = adapter.value
  markDropCard(cardDragType && event.dataTransfer.types.includes(cardDragType) ? cardAt(event.clientX, event.clientY) : undefined)
}

/**
 * Marks the card a palette drag would add to. The attribute is set on the element directly: the
 * pointer moves far more often than the cards change, and rebuilding them for it would be waste.
 */
let dropCard: Element | null = null
function markDropCard(id?: string): void {
  if (id === (dropCard?.getAttribute('data-id') ?? undefined)) return
  dropCard?.removeAttribute('data-drop-target')
  dropCard = id ? root.value?.querySelector(`.vue-flow__node[data-id="${CSS.escape(id)}"]`) ?? null : null
  dropCard?.setAttribute('data-drop-target', '')
}

function onDragLeave(event: DragEvent): void {
  if (!(event.relatedTarget instanceof Node && root.value?.contains(event.relatedTarget))) markDropCard()
}

function onDrop(event: DragEvent): void {
  markDropCard()
  const kind = event.dataTransfer?.getData(adapter.value.dragType)
  if (!kind || !adapter.value.accepts(kind) || !flow) return
  event.preventDefault()
  const card = cardAt(event.clientX, event.clientY)
  if (card && addToCard(kind, card)) return
  const point = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY })
  add(kind, { x: point.x - NODE_WIDTH / 2, y: point.y - NODE_HEIGHT / 2 })
}

/** Adds a card at `at`, or near the centre of the visible canvas. False when the edit was refused. */
function add(kind: string, at?: { x: number, y: number }): boolean {
  const page = studio.page.value
  if (!page) return false
  let position = at
  if (!position && flow) {
    // The search steps outward on a card-sized grid from the centre of the clear area, not of the
    // pane: anchored at the pane centre, the grid can leave no column fully inside the area.
    const rect = root.value?.getBoundingClientRect()
    const area = rect && visibleFlowArea(rect)
    const centre = area ? { x: area.x + area.width / 2, y: area.y + area.height / 2 } : { x: 0, y: 0 }
    position = nextFreePosition(doc.value, { x: Math.round(centre.x - NODE_WIDTH / 2), y: Math.round(centre.y - NODE_HEIGHT / 2) }, area, pageId.value)
  }
  if (addReason.value) {
    toast(addReason.value)
    emit('announce', addReason.value)
    return false
  }
  const placed = position ?? nextFreePosition(doc.value, undefined, undefined, page.id)
  const { command, id, label } = adapter.value.add(kind, placed, page)
  if (!studio.execute(command)) return false
  selectCard(id)
  reveal(placed)
  emit('announce', `Added ${label}.`)
  return true
}

const phone = useMediaQuery(CANVAS_PHONE_QUERY)
// Viewport animations run in script, out of reach of the CSS motion tokens.
const motion = useMotionPreference()
/**
 * Pointer gestures on empty canvas. A plain left drag draws a selection box; the middle and right
 * buttons pan (the library then suppresses the pane's context menu), as do Space + drag (the
 * library's pan activation key) and the Pan tool. Touch pointers skip box selection while any pan
 * button is set, so a one-finger drag still pans. A plain drag already selects, so no key starts a
 * box; Shift or ⌘/Ctrl + click adds to the selection instead.
 */
const PAN_BUTTONS = [1, 2]
const MULTI_SELECT_KEYS = ['Shift', isApplePlatform() ? 'Meta' : 'Control']

/**
 * Pane space the floating controls cover. From 640 px the corner groups (50 px tall, 16 px in)
 * sit along the top with the hint line under them: about 100 px. The build rail runs down the
 * left edge (60 px wide, 16 px in), so 76 px plus a margin there. The zoom, history and review
 * groups take about 76 px along the bottom. On a phone the header is a bar above the canvas, and
 * the rail is a row just above the bottom groups, so the bottom band is the taller one.
 *
 * `forPlacement` also keeps clear of where the selection panel shows the card just added: on a
 * wide canvas the left column (the 256 px panel beside the rail at 88 px, with a margin), on a
 * phone the band above the tool row (the panel is about 160 px tall there), where the library
 * card also stays open for the next one. A card placed there automatically would be hidden at
 * once. On a phone it also keeps clear of the top band where Connect mode's hint appears (about
 * 80 px), so a card just added can still be tapped as a connection target. Only the automatic
 * spot search uses it; a card dropped or double-clicked there stays where
 * the user put it, and a fit leaves the area alone, because nothing is selected after it.
 */
const chromeInsets = (forPlacement = false): PaneInsets => phone.value
  ? { top: forPlacement ? 96 : 12, right: 12, bottom: forPlacement ? 312 : 130, left: 12 }
  : { top: 104, right: 20, bottom: 80, left: forPlacement ? 392 : 96 }

/**
 * The pane area where an added card can go without being covered, in flow coordinates. It keeps
 * clear of the left column too, unless the pane is too narrow for a card beside it (the library
 * drawer open at tablet widths), where only the controls along the edges count.
 */
function visibleFlowArea(rect: DOMRect): { x: number, y: number, width: number, height: number } {
  const scale = flow!.getViewport().zoom
  const placement = chromeInsets(true)
  const insets = rect.width - placement.left - placement.right >= NODE_WIDTH * scale ? placement : chromeInsets()
  const topLeft = flow!.screenToFlowPosition({ x: rect.left + insets.left, y: rect.top + insets.top })
  return {
    ...topLeft,
    width: Math.max(0, rect.width - insets.left - insets.right) / scale,
    height: Math.max(0, rect.height - insets.top - insets.bottom) / scale,
  }
}

/** Fits the architecture into the pane area clear of the floating controls, with a margin. */
async function fitClear(): Promise<void> {
  const insets = chromeInsets()
  const px = (value: number) => `${value + 24}px` as const
  await flow?.fitView({ padding: { top: px(insets.top), right: px(insets.right), bottom: px(insets.bottom), left: px(insets.left) }, maxZoom: 1 })
}

/**
 * Pans, without zooming, just far enough that a card at flow position `at` is fully visible and
 * clear of the floating controls. A search near the centre can place a card off screen when the
 * centre is crowded, and a drop near an edge leaves part of the card outside the pane.
 */
function reveal(at: { x: number, y: number }): void {
  if (!flow) return
  const { x, y, zoom: scale } = flow.getViewport()
  const rect = { x: at.x * scale + x, y: at.y * scale + y, width: NODE_WIDTH * scale, height: NODE_HEIGHT * scale }
  const { dx, dy } = revealOffset(rect, { width: paneWidth.value, height: paneHeight.value }, chromeInsets())
  if (dx !== 0 || dy !== 0) void flow.setViewport({ x: x + dx, y: y + dy, zoom: scale })
}

function onInit(instance: VueFlowInstance): void {
  flow = instance
  viewport.value = instance.getViewport()
  if (pageEmpty.value) {
    const { x, y, zoom } = layoutOf(doc.value, pageId.value).viewport
    void instance.setViewport({ x, y, zoom })
  }
}

// Another page opens fitted to what it shows, or at its saved view when it is empty.
watch(pageId, async () => {
  armed.value = null
  drawing.value = null
  groupHint.value = false
  await nextTick()
  if (!flow) return
  if (pageEmpty.value) {
    const { x, y, zoom } = layoutOf(doc.value, pageId.value).viewport
    void flow.setViewport({ x, y, zoom })
  }
  else requestAnimationFrame(fitClear)
})

const root = useTemplateRef<HTMLElement>('root')

useEventListener(root, 'pointerdown', () => {
  swallowClick = false
  pointerPressed = true
}, { capture: true })

// The release's click follows pointerup in the same task, so a held-back rebuild waits one task
// and the click lands on the nodes it was pressed on.
function releasePointer(): void {
  pointerPressed = false
  if (!rebuildOnRelease) return
  rebuildOnRelease = false
  setTimeout(rebuild)
}
useEventListener(globalThis.window, 'pointerup', releasePointer, { capture: true })
useEventListener(globalThis.window, 'pointercancel', releasePointer, { capture: true })
// A press can end without either event reaching the page, when the window loses focus mid-press
// (a system menu or an app switch); release then too, so validation results are not held back.
useEventListener(globalThis.window, 'blur', releasePointer)
useEventListener(root, 'click', (event) => {
  if (!swallowClick) return
  swallowClick = false
  event.stopPropagation()
}, { capture: true })

// A finger's press also sends touchstart, which the flow's own dragging listens to and which taking
// the pointer event does not cancel (a mouse press has no such second path). The pointer event comes
// first, so by now a press taken for placing, drawing or an arrow end has set the swallow.
useEventListener(root, 'touchstart', (event) => {
  if (swallowClick) event.stopPropagation()
}, { capture: true, passive: true })

// Placement listeners come after the reset above, so the swallow they set survives it.
useEventListener(root, 'pointermove', (event: PointerEvent) => {
  lastPointer = { clientX: event.clientX, clientY: event.clientY }
})
useEventListener(root, 'pointerleave', () => {
  lastPointer = null
})
// Double-click on empty canvas (the pane itself, not a card, edge or control) opens the search there.
useEventListener(root, 'dblclick', (event: MouseEvent) => {
  if (event.target instanceof Element && event.target.classList.contains('vue-flow__pane') && !connectMode.value && !props.panMode) {
    openSearch({ clientX: event.clientX, clientY: event.clientY })
  }
})
useEventListener(globalThis.window, 'pointermove', (event: PointerEvent) => {
  if (!armed.value) return
  const rect = root.value?.getBoundingClientRect()
  const inside = rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
  ghost.value = inside ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null
})
useEventListener(root, 'pointerdown', (event: PointerEvent) => {
  if (!armed.value || event.button !== 0 || (event.target instanceof Element && event.target.closest('button, [role="group"]'))) return
  event.preventDefault()
  event.stopPropagation()
  swallowClick = true
  placeAt(event.clientX, event.clientY)
}, { capture: true })
// A tab that becomes read-only, or a switch to the Pan tool or Connect mode, ends placement and drawing.
watch(() => [studio.editable.value, props.panMode, connectMode.value] as const, ([editable, pan, connecting]) => {
  if (armed.value && (!editable || pan || connecting)) armed.value = null
  if (drawTool.value && (!editable || pan || connecting)) drawTool.value = null
})
watch(drawTool, (tool) => {
  if (tool) armed.value = null
})
watch(armed, (kind) => {
  if (kind) drawTool.value = null
})

/**
 * Drawing: with a drawing tool chosen, a drag on the canvas (over anything but a control) draws
 * the shape from corner to corner, or the arrow from start to end; a click without a drag places a
 * text box or note at its default size. The frame tool groups the components fully inside the
 * rectangle drawn. Like placement, the pointer is taken in the capture phase, before the flow.
 */
const drawing = shallowRef<{ tool: DrawTool, start: { x: number, y: number }, end: { x: number, y: number }, from?: ArrowEnd } | null>(null)
const DEFAULT_BOX: Record<Exclude<DrawTool, 'arrow' | 'frame'>, { width: number, height: number }> = {
  rectangle: { width: 160, height: 100 },
  ellipse: { width: 160, height: 100 },
  diamond: { width: 160, height: 120 },
  text: { width: 200, height: 40 },
  note: { width: 200, height: 140 },
}
const SHAPE_WORD: Record<DrawTool, string> = { rectangle: 'rectangle', ellipse: 'ellipse', diamond: 'diamond', text: 'text', note: 'note', arrow: 'arrow', frame: 'frame' }

function panePoint(event: PointerEvent): { x: number, y: number } {
  const rect = root.value!.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

useEventListener(root, 'pointerdown', (event: PointerEvent) => {
  const tool = drawTool.value
  if (!tool || !studio.editable.value || event.button !== 0) return
  // The floating controls (buttons, toolbars, fields) keep their clicks. Components and shapes on
  // the canvas are drawn over, so an arrow can start on one (a shape is itself a labelled group).
  const control = event.target instanceof Element ? event.target.closest('button, [role="group"], input, textarea') : null
  if (control && !control.closest('.vue-flow__node')) return
  event.preventDefault()
  event.stopPropagation()
  swallowClick = true
  const point = panePoint(event)
  const from = tool === 'arrow' && flow ? targetAt(toFlow(point))?.end : undefined
  drawing.value = { tool, start: point, end: point, ...(from ? { from } : {}) }
}, { capture: true })

useEventListener(globalThis.window, 'pointermove', (event: PointerEvent) => {
  if (drawing.value && root.value) drawing.value = { ...drawing.value, end: panePoint(event) }
  if (endDrag.value && root.value) moveEndDrag(panePoint(event))
  hoverPoint.value = drawTool.value === 'arrow' && root.value ? panePoint(event) : null
  if (boxSelect.value && root.value) boxSelect.value = { ...boxSelect.value, end: panePoint(event) }
})

useEventListener(globalThis.window, 'pointerup', () => {
  if (drawing.value) finishDrawing()
  if (endDrag.value) finishEndDrag()
  if (boxSelect.value) finishBoxSelect()
})

function toFlow(point: { x: number, y: number }): { x: number, y: number } {
  const { x, y, zoom: scale } = flow!.getViewport()
  return { x: Math.round((point.x - x) / scale), y: Math.round((point.y - y) / scale) }
}

function finishDrawing(): void {
  const current = drawing.value
  drawing.value = null
  const page = pageId.value
  if (!current || !flow || !page) return
  const { tool } = current
  const start = toFlow(current.start)
  const end = toFlow(current.end)
  const dragged = Math.hypot(current.end.x - current.start.x, current.end.y - current.start.y) >= 6
  drawTool.value = null
  if (tool === 'frame') {
    if (!dragged) return
    const rect = { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) }
    const { command, groupId } = adapter.value.frame(rect, page)
    if (studio.execute(command)) {
      studio.select({ nodeIds: [], edgeIds: [], groupId })
      emit('announce', `Grouped the ${adapter.value.noun}s inside the frame.`)
    }
    return
  }
  if (tool === 'arrow') {
    if (!dragged) return
    const from = current.from
    const hit = targetAt(end)?.end
    const to = hit && !(from && sameEnd(hit, from)) ? hit : undefined
    create(page, { shape: 'arrow', points: [start, end], ...(from ? { start: from } : {}), ...(to ? { end: to } : {}) }, tool)
    if (from || to) emit('announce', from && to ? 'Arrow attached at both ends.' : 'Arrow attached at one end.')
    return
  }
  const size = DEFAULT_BOX[tool]
  const box = dragged
    ? { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) }
    : { x: start.x - size.width / 2, y: start.y - size.height / 2, ...size }
  create(page, { shape: tool, ...box }, tool)
}

function create(page: string, input: Parameters<typeof addAnnotation>[1], tool: DrawTool): void {
  const { command, annotationId } = addAnnotation(page, input)
  if (!studio.execute(command)) return
  studio.select({ nodeIds: [], edgeIds: [], annotationIds: [annotationId] })
  emit('announce', `Added ${SHAPE_WORD[tool]}.`)
  if (tool === 'text' || tool === 'note' || tool === 'rectangle' || tool === 'ellipse' || tool === 'diamond') editAnnotation.value = annotationId
}

// --- Attaching arrows ------------------------------------------------------------------------
// An arrow attaches to a component or a box shape where it starts or ends: drawn from or onto
// one with the Arrow tool, pulled out of a selected shape's connection points, or by dragging a
// selected arrow's end handle onto one. The target under the pointer is outlined, with its
// connection points, so the user sees what the end will attach to before letting go.

/** How far outside a target (in screen pixels) an end still attaches to it. */
const ATTACH_SLOP = 8

const sameEnd = (a: ArrowEnd, b: ArrowEnd) => a.kind === b.kind && a.id === b.id

/** The topmost component or box shape at a flow point (components draw above shapes). */
function targetAt(point: { x: number, y: number }, exclude?: ArrowEnd): { end: ArrowEnd, box: TargetBox } | undefined {
  const page = studio.page.value
  if (!page || !flow) return undefined
  const slop = ATTACH_SLOP / flow.getViewport().zoom
  const hits = (b: TargetBox) => point.x >= b.x - slop && point.x <= b.x + b.width + slop && point.y >= b.y - slop && point.y <= b.y + b.height + slop
  const candidates: ArrowEnd[] = [
    ...[...placedCards()].reverse().map(p => ({ kind: adapter.value.arrowTarget, id: p.id })),
    ...[...page.annotations].reverse().filter(a => a.shape !== 'arrow').map(a => ({ kind: 'shape' as const, id: a.id })),
  ]
  for (const end of candidates) {
    if (exclude && sameEnd(end, exclude)) continue
    const box = targetBox(page, end)
    if (box && hits(box)) return { end, box }
  }
  return undefined
}

/** The pointer over the pane while the Arrow tool is chosen, for the hover outline. */
const hoverPoint = shallowRef<{ x: number, y: number } | null>(null)

/** A selected arrow's end being dragged: which end, and the pointer in pane pixels. */
const endDrag = shallowRef<{ arrowId: string, side: ArrowSide, point: { x: number, y: number } } | null>(null)

const selectedArrow = computed(() => {
  const ids = studio.selection.value.annotationIds ?? []
  if (ids.length !== 1 || selectedCards().length > 0 || !studio.editable.value) return undefined
  const annotation = studio.page.value?.annotations.find(a => a.id === ids[0])
  return annotation?.shape === 'arrow' && (annotation.points?.length ?? 0) >= 2 ? annotation : undefined
})

const selectedShape = computed(() => {
  const ids = studio.selection.value.annotationIds ?? []
  if (ids.length !== 1 || selectedCards().length > 0 || !studio.editable.value || drawTool.value || props.panMode) return undefined
  const annotation = studio.page.value?.annotations.find(a => a.id === ids[0])
  return annotation && annotation.shape !== 'arrow' ? annotation : undefined
})

const toPane = (p: { x: number, y: number }) => ({ x: p.x * viewport.value.zoom + viewport.value.x, y: p.y * viewport.value.zoom + viewport.value.y })

/** The four side midpoints of a box, in pane pixels: where its connection points show. */
function connectionPoints(box: TargetBox): Array<{ side: string, x: number, y: number }> {
  const a = toPane({ x: box.x, y: box.y })
  const b = toPane({ x: box.x + box.width, y: box.y + box.height })
  const cx = (a.x + b.x) / 2
  const cy = (a.y + b.y) / 2
  return [{ side: 'top', x: cx, y: a.y }, { side: 'right', x: b.x, y: cy }, { side: 'bottom', x: cx, y: b.y }, { side: 'left', x: a.x, y: cy }]
}

/** The target outlined under the pointer: while drawing an arrow, dragging an end, or hovering with the Arrow tool. */
const attachTarget = computed(() => {
  // The reactive inputs are read before the flow check: a computed that returns before reading
  // any of them (the flow is set up after mount) would never re-run.
  const d = drawing.value
  const drag = endDrag.value
  const hover = hoverPoint.value
  void viewport.value
  if (!flow) return undefined
  if (d?.tool === 'arrow') return targetAt(toFlow(d.end), d.from)
  if (drag && selectedArrow.value) {
    const other = drag.side === 'start' ? selectedArrow.value.end : selectedArrow.value.start
    return targetAt(toFlow(drag.point), other)
  }
  if (drawTool.value === 'arrow' && hover && !d) return targetAt(toFlow(hover))
  return undefined
})

const attachOutline = computed(() => {
  const target = attachTarget.value
  if (!target) return undefined
  const a = toPane({ x: target.box.x, y: target.box.y })
  const b = toPane({ x: target.box.x + target.box.width, y: target.box.y + target.box.height })
  return {
    style: { left: `${a.x - 4}px`, top: `${a.y - 4}px`, width: `${b.x - a.x + 8}px`, height: `${b.y - a.y + 8}px` },
    round: target.box.outline === 'ellipse',
    points: connectionPoints(target.box),
  }
})

/** The selected shape's connection points; pulling one out draws an arrow attached to the shape. */
const shapeConnectors = computed(() => {
  const shape = selectedShape.value
  const page = studio.page.value
  if (!shape || !page) return []
  void viewport.value
  const box = targetBox(page, { kind: 'shape', id: shape.id })
  return box ? connectionPoints(box) : []
})

/** The selected arrow's end handles, in pane pixels. */
const arrowHandles = computed(() => {
  const arrow = selectedArrow.value
  if (!arrow || endDrag.value) return []
  void viewport.value
  const points = arrow.points!
  return (['start', 'end'] as const).map((side) => {
    const p = toPane(side === 'start' ? points[0]! : points[points.length - 1]!)
    return { side, x: p.x, y: p.y, attached: !!arrow[side] }
  })
})

useEventListener(root, 'pointerdown', (event: PointerEvent) => {
  if (event.button !== 0 || !(event.target instanceof Element) || !studio.editable.value) return
  const connector = event.target.closest<HTMLElement>('[data-arrow-from]')
  const handle = event.target.closest<HTMLElement>('[data-arrow-end]')
  if (!connector && !handle) return
  event.preventDefault()
  event.stopPropagation()
  swallowClick = true
  ;(event.target as Element).releasePointerCapture?.(event.pointerId)
  const point = panePoint(event)
  if (connector) {
    drawing.value = { tool: 'arrow', start: point, end: point, from: { kind: 'shape', id: connector.dataset.arrowFrom! } }
    return
  }
  if (selectedArrow.value) endDrag.value = { arrowId: selectedArrow.value.id, side: handle!.dataset.arrowEnd as ArrowSide, point }
}, { capture: true })

/** Shows the dragged end where the pointer is (the other end still routed to its target). */
function moveEndDrag(point: { x: number, y: number }): void {
  const drag = endDrag.value
  const arrow = selectedArrow.value
  const page = studio.page.value
  if (!drag || !arrow || !page || !flow) return
  endDrag.value = { ...drag, point }
  const points = [...arrow.points!]
  points[drag.side === 'start' ? 0 : points.length - 1] = toFlow(point)
  const other = drag.side === 'start' ? arrow.end : arrow.start
  const routed = routePoints(points, drag.side === 'end' && other ? targetBox(page, other) : undefined, drag.side === 'start' && other ? targetBox(page, other) : undefined)
  const box = arrowBox(routed)
  const id = `${ANNOTATION_NODE_PREFIX}${arrow.id}`
  const current = flow.getNode(id)
  if (current) flow.updateNode(id, { position: { x: box.x, y: box.y }, data: { ...current.data, points: routed.map(p => ({ x: p.x - box.x, y: p.y - box.y })) } })
}

function finishEndDrag(): void {
  const drag = endDrag.value
  endDrag.value = null
  const page = pageId.value
  if (!drag || !page || !flow) return
  const arrow = studio.page.value?.annotations.find(a => a.id === drag.arrowId)
  const other = arrow && (drag.side === 'start' ? arrow.end : arrow.start)
  const hit = targetAt(toFlow(drag.point), other)?.end
  if (studio.execute(moveArrowEnd(page, drag.arrowId, drag.side, toFlow(drag.point), hit))) {
    emit('announce', hit ? 'Arrow attached.' : (arrow?.[drag.side] ? 'Arrow detached.' : 'Arrow end moved.'))
  }
  else rebuild()
}

/** The shape or frame being drawn, in pane pixels. */
const drawingBox = computed(() => {
  const d = drawing.value
  if (!d || d.tool === 'arrow') return undefined
  return { left: `${Math.min(d.start.x, d.end.x)}px`, top: `${Math.min(d.start.y, d.end.y)}px`, width: `${Math.abs(d.end.x - d.start.x)}px`, height: `${Math.abs(d.end.y - d.start.y)}px` }
})

/**
 * Alt + drag draws a selection box even when it starts on a component (a plain drag there moves
 * the component). It selects the components and shapes lying fully inside, as the flow's own box
 * does on empty canvas.
 */
const boxSelect = shallowRef<{ start: { x: number, y: number }, end: { x: number, y: number } } | null>(null)

useEventListener(root, 'pointerdown', (event: PointerEvent) => {
  if (!event.altKey || event.button !== 0 || drawTool.value || armed.value || props.panMode || connectMode.value) return
  if (!(event.target instanceof Element) || !event.target.closest('.vue-flow__node') || event.target.closest('button, input, textarea')) return
  event.preventDefault()
  event.stopPropagation()
  swallowClick = true
  const point = panePoint(event)
  boxSelect.value = { start: point, end: point }
}, { capture: true })

/**
 * Touch long-press: holding a finger still on a component or shape for half a second adds it to
 * the selection, or takes it out, as Shift-click does with a mouse. A one-finger drag still moves
 * the item or pans, and a second finger (a pinch zoom) cancels the press.
 */
const LONG_PRESS_MS = 500
const LONG_PRESS_SLOP = 10
let press: { pointerId: number, x: number, y: number, timer: ReturnType<typeof setTimeout> } | null = null
const activeTouches = new Set<number>()

function cancelPress(): void {
  if (press) clearTimeout(press.timer)
  press = null
}

useEventListener(root, 'pointerdown', (event: PointerEvent) => {
  if (event.pointerType === 'mouse') return
  activeTouches.add(event.pointerId)
  cancelPress()
  if (activeTouches.size > 1 || props.panMode || connectMode.value || drawTool.value || armed.value) return
  const element = event.target instanceof Element ? event.target.closest<HTMLElement>('.vue-flow__node') : null
  const flowId = element?.dataset.id
  if (!flowId || !(isComponentNodeId(flowId) || flowId.startsWith(ANNOTATION_NODE_PREFIX))) return
  press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, timer: setTimeout(() => togglePressed(flowId), LONG_PRESS_MS) }
}, { capture: true })

useEventListener(globalThis.window, 'pointermove', (event: PointerEvent) => {
  if (press && event.pointerId === press.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > LONG_PRESS_SLOP) cancelPress()
})

function endTouch(event: PointerEvent): void {
  activeTouches.delete(event.pointerId)
  if (press?.pointerId === event.pointerId) cancelPress()
}
useEventListener(globalThis.window, 'pointerup', endTouch)
useEventListener(globalThis.window, 'pointercancel', endTouch)

function togglePressed(flowId: string): void {
  press = null
  // The finger's release would otherwise click the item and select it alone.
  swallowClick = true
  const current = studio.selection.value
  const isNode = isComponentNodeId(flowId)
  const id = isNode ? flowId : flowId.slice(ANNOTATION_NODE_PREFIX.length)
  const { cards } = adapter.value.selected(current)
  const list = isNode ? cards : current.annotationIds ?? []
  const had = list.includes(id)
  const next = had ? list.filter(x => x !== id) : [...list, id]
  const cardIds = isNode ? next : cards
  const annotationIds = isNode ? current.annotationIds ?? [] : next
  studio.select(cardIds.length || annotationIds.length ? { ...adapter.value.selection(cardIds, []), ...(annotationIds.length ? { annotationIds } : {}) } : EMPTY_SELECTION)
  const count = cardIds.length + annotationIds.length
  emit('announce', `${had ? 'Removed from' : 'Added to'} the selection. ${count} selected.`)
  showGroupHint()
}

// A touch the browser takes over (a scroll or system gesture) ends whatever it was drawing.
useEventListener(globalThis.window, 'pointercancel', () => {
  if (drawing.value) drawing.value = null
  if (endDrag.value) {
    endDrag.value = null
    rebuild()
  }
  boxSelect.value = null
})

function finishBoxSelect(): void {
  const box = boxSelect.value
  boxSelect.value = null
  if (!box || !flow) return
  const a = toFlow(box.start)
  const b = toFlow(box.end)
  const left = Math.min(a.x, b.x)
  const top = Math.min(a.y, b.y)
  const right = Math.max(a.x, b.x)
  const bottom = Math.max(a.y, b.y)
  const within = (n: FlowNode) => {
    const width = n.width === undefined ? NODE_WIDTH : Number(n.width)
    const height = n.height === undefined ? NODE_HEIGHT : Number(n.height)
    return n.position.x >= left && n.position.y >= top && n.position.x + width <= right && n.position.y + height <= bottom
  }
  const inside = flowNodes.value.filter(n => n.type !== 'archBoundary' && n.type !== 'archGroup' && within(n))
  const cardIds = inside.filter(n => isComponentNodeId(n.id)).map(n => n.id)
  const annotationIds = inside.filter(n => n.id.startsWith(ANNOTATION_NODE_PREFIX)).map(n => n.id.slice(ANNOTATION_NODE_PREFIX.length))
  studio.select(cardIds.length || annotationIds.length ? { ...adapter.value.selection(cardIds, []), ...(annotationIds.length ? { annotationIds } : {}) } : EMPTY_SELECTION)
  showGroupHint()
}

const selectBoxStyle = computed(() => {
  const box = boxSelect.value
  if (!box) return undefined
  return { left: `${Math.min(box.start.x, box.end.x)}px`, top: `${Math.min(box.start.y, box.end.y)}px`, width: `${Math.abs(box.end.x - box.start.x)}px`, height: `${Math.abs(box.end.y - box.start.y)}px` }
})

/**
 * After a box selection of two or more components, a small Group (⌘G) button shows just above
 * them, since grouping is the usual next step; it goes once the selection changes.
 */
const groupHint = shallowRef(false)

function showGroupHint(): void {
  groupHint.value = studio.editable.value && selectedCards().length >= 2
  if (groupHint.value) emit('announce', `${selectedCards().length} ${adapter.value.noun}s selected. Press ${keyLabel('mod+g')} to group them.`)
}

const groupHintStyle = computed(() => {
  if (!groupHint.value) return undefined
  const ids = new Set(selectedCards())
  const placed = placedCards().filter(p => ids.has(p.id))
  if (placed.length < 2) return undefined
  const { x, y, zoom: scale } = viewport.value
  const left = Math.min(...placed.map(p => p.x)) * scale + x
  const right = (Math.max(...placed.map(p => p.x)) + NODE_WIDTH) * scale + x
  const top = Math.min(...placed.map(p => p.y)) * scale + y
  return { left: `${Math.round((left + right) / 2)}px`, top: `${Math.max(8, Math.round(top - 40))}px` }
})

/**
 * Keyboard selection of connections. @xyflow/vue 2.1.0 renders its edge handler as `onKeyDown`,
 * which Vue binds to a "key-down" event that never fires, so Enter and Space on a focused edge
 * do nothing there. Enter or Space selects the focused connection here; pressed again on the
 * selected connection, it opens the connection popover.
 */
function onEdgeKeydown(event: KeyboardEvent): void {
  if ((event.key !== 'Enter' && event.key !== ' ') || props.panMode || !(event.target instanceof Element)) return
  const edgeId = event.target.closest('.vue-flow__edge')?.getAttribute('data-id')
  if (!edgeId) return
  event.preventDefault()
  const selection = adapter.value.selected(studio.selection.value)
  if (selection.edges.length === 1 && selection.edges[0] === edgeId && selection.cards.length === 0) {
    const anchor = root.value?.querySelector<HTMLElement>('[data-edit-connection]')
    if (anchor) studio.connectionEditor.value = { edgeId, anchor }
    return
  }
  selectEdge(edgeId)
  emit('announce', 'Connection selected. Press Enter to edit it.')
  // Selecting rebuilds the edges, which can replace the focused element; keep focus on the edge.
  void nextTick(() => {
    const element = root.value?.querySelector<SVGElement>(`.vue-flow__edge[data-id="${CSS.escape(edgeId)}"]`)
    if (element && globalThis.document.activeElement !== element) element.focus()
  })
}

function canNudge(event: KeyboardEvent): boolean {
  return studio.editable.value
    && event.target instanceof Element
    && !!root.value?.contains(event.target)
    && !!event.target.closest('.vue-flow__node.selected')
    && selectedCards().length > 0
}

function nudgeSelection(event: KeyboardEvent, dx: number, dy: number): void {
  // Vue Flow handles arrow keys on the wrapper by moving only its transient view.
  event.stopPropagation()
  const ids = new Set(selectedCards())
  const positions = flowNodes.value
    .filter(node => ids.has(node.id))
    .map(node => ({ id: node.id, x: node.position.x + dx, y: node.position.y + dy }))
  if (!pageId.value) return
  const command = adapter.value.move(positions, pageId.value)
  if (studio.execute({ ...command, coalesceKey: `nudge:${[...ids].sort().join(',')}` })) emit('announce', 'Moved selection.')
}

useShortcut({ ...shortcut('studio.nudge-left'), when: canNudge, handler: event => nudgeSelection(event, -10, 0) })
useShortcut({ ...shortcut('studio.nudge-right'), when: canNudge, handler: event => nudgeSelection(event, 10, 0) })
useShortcut({ ...shortcut('studio.nudge-up'), when: canNudge, handler: event => nudgeSelection(event, 0, -10) })
useShortcut({ ...shortcut('studio.nudge-down'), when: canNudge, handler: event => nudgeSelection(event, 0, 10) })

// The first fit waits for both measured nodes and a non-zero viewport size.
const nodesReady = shallowRef(false)
const { width: paneWidth, height: paneHeight } = useElementSize(root)

/** The view before the pane narrowed, to go back to if nobody has moved it since. */
let beforeNarrow: { from: { x: number, y: number, zoom: number }, to: { x: number, y: number, zoom: number } } | undefined

/**
 * Opening the sidebar takes the right part of the pane. Content that was in full view stays in
 * full view: it moves left just far enough, or is fitted when the pane has become too narrow.
 * When the pane widens again, the earlier view comes back.
 */
watch(paneWidth, async (width, before) => {
  if (!flow || pageEmpty.value || !before || !width) return
  const view = flow.getViewport()
  const same = (a: { x: number, y: number, zoom: number }) => Math.abs(a.x - view.x) < 1 && Math.abs(a.y - view.y) < 1 && Math.abs(a.zoom - view.zoom) < 0.001
  if (width > before) {
    if (beforeNarrow && same(beforeNarrow.to)) void flow.setViewport(beforeNarrow.from)
    beforeNarrow = undefined
    return
  }
  const cards = adapter.value.placed(studio.page.value)
  const left = Math.min(...cards.map(c => c.x)) * view.zoom + view.x
  const right = (Math.max(...cards.map(c => c.x)) + NODE_WIDTH) * view.zoom + view.x
  const insets = chromeInsets()
  if (left < 0 || right > before || right <= width - insets.right) return
  if (right - left <= width - insets.left - insets.right) {
    const to = { ...view, x: view.x - (right - (width - insets.right)) }
    beforeNarrow = { from: beforeNarrow?.from ?? view, to }
    void flow.setViewport(to)
    return
  }
  const from = beforeNarrow?.from ?? view
  await fitClear()
  beforeNarrow = { from, to: flow.getViewport() }
})

// A blank sketch already has its viewport. Fit only a graph present when the canvas opens.
let fitted = placedCards().length === 0 && (studio.page.value?.annotations.length ?? 0) === 0

function onNodesInitialized(): void {
  nodesReady.value = true
}

watch([nodesReady, paneWidth, paneHeight], ([ready, width, height]) => {
  if (fitted || !ready || !flow || width === 0 || height === 0) return
  fitted = true
  if (pageEmpty.value) return
  requestAnimationFrame(fitClear)
})

// The new cards need a render, and then their measurements, before they count for the fit.
watch(studio.fitRequests, async () => {
  await nextTick()
  requestAnimationFrame(() => requestAnimationFrame(fitClear))
})

// The project bar's zoom control and the canvas (wheel, pinch) both change the zoom level. While a
// zoom requested by the control animates, the flow reports each intermediate viewport; writing those
// back would restart the animation from the intermediate level and stop it a step short, so they
// are ignored until it settles.
let zoomingTo: number | null = null
watch(zoom, (value) => {
  if (!flow || Math.abs(flow.getViewport().zoom - value) <= 0.001) return
  zoomingTo = value
  void flow.zoomTo(value, { duration: motion.reduced.value ? 0 : 120 }).finally(() => {
    if (zoomingTo === value) zoomingTo = null
  })
})

function onViewportChange(next: { x: number, y: number, zoom: number }): void {
  viewport.value = next
  if (zoomingTo !== null) return
  const rounded = Math.round(next.zoom * 100) / 100
  if (rounded !== zoom.value) zoom.value = rounded
}

watch(studio.reveal, (request) => {
  if (!request || !flow) return
  const cardId = request.nodeId ?? request.serviceId ?? request.stageId ?? (request.edgeId ? adapter.value.sourceOf(doc.value, request.edgeId) : undefined)
  const position = placedCards().find(p => p.id === cardId)
  if (position) void flow.setCenter(position.x + NODE_WIDTH / 2, position.y + NODE_HEIGHT / 2, { zoom: Math.max(flow.getViewport().zoom, 0.8), duration: motion.reduced.value ? 0 : 200 })
})

const empty = computed(() => doc.value.nodes.length === 0)
/** Whether the open page shows nothing yet: no component and no shape. */
const pageEmpty = computed(() => placedCards().length === 0 && (studio.page.value?.annotations.length ?? 0) === 0)

/** The flow's pan and zoom, mirrored for sizing the placement ghost in pane pixels. */
const viewport = shallowRef({ x: 0, y: 0, zoom: 1 })
/**
 * A component's context menu, opened by a right-click (or the context-menu key) on its card. The
 * menu anchors to an invisible point at the pointer; it lists the same actions as the selection
 * panel, with their keys.
 */
const menu = shallowRef<{ nodeId: string, x: number, y: number }>()
const menuOpen = computed({
  get: () => !!menu.value,
  set: (open) => {
    if (!open) menu.value = undefined
  },
})
const menuReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))
const menuName = computed(() => (menu.value ? nameOf(menu.value.nodeId) : undefined))
/** The component the menu is for; other cards have no technology or requirements of their own. */
const menuNode = computed(() => (menu.value && adapter.value.arrowTarget === 'component' ? findNode(doc.value, menu.value.nodeId) : undefined))
let menuAction: (() => void) | undefined
/** A key combination as the menu shows it: ⌘D on Apple platforms, Ctrl+D elsewhere. */
const keyLabel = (keys: string) => formatKeys(keys).join(isApplePlatform() ? '' : '+')

function onNodeContextMenu({ event, node }: NodeMouseEvent): void {
  if (node.type !== 'arch' || props.panMode || connectMode.value) return
  event.preventDefault()
  const rect = root.value?.getBoundingClientRect()
  const point = 'clientX' in event ? event : { clientX: 0, clientY: 0 }
  selectCard(node.id)
  menu.value = { nodeId: node.id, x: point.clientX - (rect?.left ?? 0), y: point.clientY - (rect?.top ?? 0) }
}

/** Runs once the menu has closed, so focus moves where the action sends it, not back to the anchor. */
function chooseFromMenu(action: () => void): void {
  menuAction = action
}
function onMenuCloseAutoFocus(event: Event): void {
  event.preventDefault()
  const nodeId = menu.value?.nodeId ?? selectedCards()[0]
  const action = menuAction
  menuAction = undefined
  if (action) {
    action()
    return
  }
  if (nodeId) globalThis.document.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(nodeId)}"]`)?.focus()
}
const connectSourceName = computed(() => (connectSource.value ? nameOf(connectSource.value) : undefined))

defineExpose({ add, arm, armed, placeArmed, openSearch, startRename, renameGroup: requestGroupRename, cancelPending, fitView: () => void fitClear() })
</script>

<template>
  <div
    ref="root"
    class="studio-canvas relative size-full overflow-hidden"
    :data-tool="canvasTool"
    @keydown="onEdgeKeydown"
    @scroll.capture="undoBrowserScroll($event, flow, chromeInsets())"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <VueFlow
      v-model:nodes="flowNodes"
      v-model:edges="flowEdges"
      :node-types="nodeTypes"
      :edge-types="edgeTypes"
      :connection-mode="ConnectionMode.Loose"
      :is-valid-connection="isValidConnection"
      :nodes-draggable="studio.editable.value && !props.panMode && !connectMode && !drawTool"
      :nodes-connectable="studio.editable.value && !props.panMode && !connectMode"
      :edges-reconnectable="studio.editable.value && !props.panMode && !connectMode"
      :elements-selectable="!props.panMode && !connectMode"
      :pan-on-drag="props.panMode ? true : PAN_BUTTONS"
      :selection-on-drag="!props.panMode && !connectMode && !drawTool"
      :selection-key-code="null"
      :multi-selection-key-code="MULTI_SELECT_KEYS"
      :zoom-on-double-click="false"
      :delete-key-code="null"
      :min-zoom="0.1"
      :max-zoom="2"
      :snap-to-grid="!freeDrag"
      :snap-grid="[10, 10]"
      color-mode="light"
      attribution-position="bottom-right"
      role="region"
      :aria-label="adapter.label"
      @init="onInit"
      @nodes-initialized="onNodesInitialized"
      @selection-change="onSelectionChange"
      @selection-end="showGroupHint"
      @node-double-click="onNodeDoubleClick"
      @edge-double-click="onEdgeDoubleClick"
      @node-drag-start="draggingNode = true"
      @node-drag="onNodeDrag"
      @node-drag-stop="onDragStop"
      @node-click="onNodeClick"
      @node-context-menu="onNodeContextMenu"
      @pane-click="onPaneClick"
      @connect-start="onConnectStart"
      @connect="onConnect"
      @connect-end="onConnectEnd"
      @reconnect-start="onReconnectStart"
      @reconnect="onReconnect"
      @reconnect-end="onReconnectEnd"
      @viewport-change="onViewportChange"
    >
      <MiniMap
        v-if="props.minimap"
        pannable
        zoomable
        :node-color="'var(--color-elevated)'"
        :node-stroke-color="'var(--color-control-border)'"
        mask-color="rgb(245 247 242 / 0.8)"
        aria-label="Minimap"
        class="studio-minimap"
      />
    </VueFlow>
    <div
      v-if="guides.x !== undefined"
      aria-hidden="true"
      class="snap-guide pointer-events-none absolute inset-y-0 z-1 border-l border-dashed border-mint"
      :style="{ left: `${guides.x}px` }"
    />
    <div
      v-if="guides.y !== undefined"
      aria-hidden="true"
      class="snap-guide pointer-events-none absolute inset-x-0 z-1 border-t border-dashed border-mint"
      :style="{ top: `${guides.y}px` }"
    />
    <div
      v-if="drawingBox && drawing"
      aria-hidden="true"
      class="pointer-events-none absolute z-5 border-2 border-dashed border-mint"
      :class="[drawing.tool === 'ellipse' ? 'rounded-[50%]' : 'rounded-md', drawing.tool === 'frame' ? 'bg-mint/5' : '']"
      :style="drawingBox"
      data-testid="drawing-preview"
    />
    <svg
      v-if="drawing && drawing.tool === 'arrow'"
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 z-5 size-full"
    >
      <line
        :x1="drawing.start.x"
        :y1="drawing.start.y"
        :x2="drawing.end.x"
        :y2="drawing.end.y"
        class="stroke-mint"
        stroke-width="2"
        stroke-dasharray="6 4"
      />
    </svg>
    <!-- What an arrow end will attach to: the target outlined, with its connection points. -->
    <div
      v-if="attachOutline"
      aria-hidden="true"
      class="attach-outline pointer-events-none absolute z-5 border-2 border-mint"
      :class="attachOutline.round ? 'rounded-[50%]' : 'rounded-lg'"
      :style="attachOutline.style"
      data-testid="attach-target"
    />
    <template v-if="attachOutline">
      <span
        v-for="point in attachOutline.points"
        :key="point.side"
        aria-hidden="true"
        class="connection-point pointer-events-none absolute z-5"
        :style="{ left: `${point.x}px`, top: `${point.y}px` }"
      />
    </template>
    <!-- A selected shape's connection points: pull one out to draw an arrow attached to the shape.
         Keyboard users connect shapes from the shape's inspector. -->
    <span
      v-for="point in shapeConnectors"
      :key="point.side"
      aria-hidden="true"
      class="connection-point connection-point-live absolute z-6"
      :style="{ left: `${point.x}px`, top: `${point.y}px` }"
      :data-arrow-from="selectedShape?.id"
      :data-testid="`connector-${point.side}`"
      title="Drag to draw an arrow from this shape"
    />
    <!-- A selected arrow's ends: drag one onto a component or shape to attach it, or off to free it. -->
    <span
      v-for="handle in arrowHandles"
      :key="handle.side"
      aria-hidden="true"
      class="arrow-end-handle absolute z-6"
      :class="{ attached: handle.attached }"
      :style="{ left: `${handle.x}px`, top: `${handle.y}px` }"
      :data-arrow-end="handle.side"
      :data-testid="`arrow-${handle.side}`"
      :title="handle.attached ? 'Drag to move or detach this end' : 'Drag onto a component or shape to attach'"
    />
    <div
      v-if="selectBoxStyle"
      aria-hidden="true"
      class="pointer-events-none absolute z-5 rounded-sm border border-mint bg-mint/10"
      :style="selectBoxStyle"
      data-testid="alt-selection-box"
    />
    <Button
      v-if="groupHintStyle"
      variant="outline"
      size="sm"
      class="absolute z-6 -translate-x-1/2 float-surface"
      :style="groupHintStyle"
      data-testid="group-hint"
      @click="groupHint = false; emit('group')"
    >
      <Group aria-hidden="true" /> Group <span class="text-text-muted">{{ keyLabel('mod+g') }}</span>
    </Button>
    <DropdownMenu v-model:open="menuOpen">
      <DropdownMenuTrigger as-child>
        <span
          class="pointer-events-none absolute size-px"
          :style="menu ? { left: `${menu.x}px`, top: `${menu.y}px` } : { left: '0', top: '0' }"
          aria-hidden="true"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        v-if="menuName !== undefined"
        align="start"
        class="w-56"
        :aria-label="`Actions for ${menuName}`"
        @close-auto-focus="onMenuCloseAutoFocus"
      >
        <DropdownMenuItem
          :disabled="!studio.editable.value"
          @select="chooseFromMenu(() => emit('action', 'rename'))"
        >
          <Pencil aria-hidden="true" /> <MenuItemText :reason="menuReason">
            Rename
          </MenuItemText> <DropdownMenuShortcut>{{ keyLabel('f2') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!studio.editable.value"
          @select="chooseFromMenu(() => emit('action', 'connect'))"
        >
          <Cable aria-hidden="true" /> <MenuItemText :reason="menuReason">
            Connect…
          </MenuItemText> <DropdownMenuShortcut>{{ keyLabel('c') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          v-if="menuNode"
          :disabled="!!technologyUnavailableReason(menuNode)"
          @select="chooseFromMenu(() => emit('action', 'technology'))"
        >
          <Cpu aria-hidden="true" /> <MenuItemText :reason="technologyUnavailableReason(menuNode)">
            Technology
          </MenuItemText>
        </DropdownMenuItem>
        <DropdownMenuItem
          v-if="menuNode"
          @select="chooseFromMenu(() => emit('action', 'requirements'))"
        >
          <ListChecks aria-hidden="true" /> Requirements
        </DropdownMenuItem>
        <DropdownMenuItem @select="chooseFromMenu(() => emit('details'))">
          <PanelRight aria-hidden="true" /> All details
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          :disabled="!studio.editable.value"
          @select="chooseFromMenu(() => emit('action', 'duplicate'))"
        >
          <Copy aria-hidden="true" /> <MenuItemText :reason="menuReason">
            Duplicate
          </MenuItemText> <DropdownMenuShortcut>{{ keyLabel('mod+d') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!studio.editable.value"
          @select="chooseFromMenu(() => emit('action', 'group'))"
        >
          <Group aria-hidden="true" /> <MenuItemText :reason="menuReason">
            Group
          </MenuItemText> <DropdownMenuShortcut>{{ keyLabel('mod+g') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          :disabled="!studio.editable.value"
          @select="chooseFromMenu(() => emit('action', 'delete'))"
        >
          <Trash2 aria-hidden="true" /> <MenuItemText :reason="menuReason">
            Delete
          </MenuItemText> <DropdownMenuShortcut>{{ keyLabel('delete') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <CanvasNameField
      v-if="renaming"
      :key="renaming.nodeId"
      :node-id="renaming.nodeId"
      :name="renaming.name"
      :optional="adapter.optionalName"
      :box="renaming.box"
      @rename="onRename"
      @close="endRename"
    />
    <slot
      v-if="search"
      name="search"
      :at="search"
      :pane="{ width: paneWidth, height: paneHeight }"
      :source="search.source"
      :into="search.into"
      :choose="chooseFromSearch"
      :choose-existing="chooseExisting"
      :close="closeSearch"
    >
      <ComponentSearchPopover
        :at="search"
        :pane="{ width: paneWidth, height: paneHeight }"
        :source="search.source"
        @choose="chooseFromSearch"
        @choose-existing="chooseExisting"
        @close="closeSearch"
      />
    </slot>
    <div
      v-if="ghostStyle && armed"
      class="pointer-events-none absolute top-0 left-0 z-5 grid place-items-center rounded-lg border-2 border-dashed border-mint bg-panel/80 text-xs font-semibold text-text"
      :style="ghostStyle"
      aria-hidden="true"
      data-testid="placement-ghost"
    >
      {{ adapter.addLabel(armed) }}
    </div>
    <div
      v-if="armed"
      class="pointer-events-none absolute inset-x-2 top-16 z-6 flex justify-center"
    >
      <p
        class="max-w-full rounded-lg float-surface px-3 py-1.5 text-sm text-text"
        data-testid="placement-banner"
      >
        <span class="font-semibold">Placing {{ adapter.addLabel(armed) }}:</span>
        {{ adapter.placeHint ?? 'click where it goes, or press Enter for the centre of the view. Escape cancels.' }}
      </p>
    </div>
    <div
      v-if="connectMode"
      class="pointer-events-none absolute inset-x-2 top-16 z-6 flex justify-center"
    >
      <div
        class="pointer-events-auto flex max-w-full items-center gap-3 rounded-lg float-surface py-1.5 pr-1.5 pl-3 text-sm text-text"
        data-testid="connect-mode-banner"
      >
        <p class="min-w-0">
          <span class="font-semibold">Connect mode:</span>
          {{ connectSourceName ? `tap the ${adapter.noun} to connect ${connectSourceName} to.` : `tap the ${adapter.noun} to connect from.` }}
        </p>
        <Button
          variant="outline"
          size="sm"
          @click="connectMode = false"
        >
          Cancel
        </Button>
      </div>
    </div>
    <!-- The welcome shows only on an empty page (no components and no shapes), and steps aside
         while a component is being chosen or placed, or a shape drawn. -->
    <slot
      v-if="pageEmpty && adapter.ownWelcome && !search && !armed && !drawTool"
      name="welcome"
    />
    <CanvasWelcome
      v-else-if="empty && pageEmpty && !addReason && studio.editable.value && !search && !armed && !drawTool"
      :compact="phone"
      :note="!props.panMode"
    />
    <div
      v-else-if="empty && adapter.arrowTarget === 'component' && !studio.editable.value"
      class="pointer-events-none absolute inset-0 grid place-items-center"
      data-testid="canvas-empty"
    >
      <p class="text-sm text-text-muted">
        This architecture has no components yet.
      </p>
    </div>
  </div>
</template>

<style scoped>
/* The card a dragged step would be added to. */
.studio-canvas :deep(.vue-flow__node[data-drop-target]) {
  border-radius: 0.75rem;
  outline: 2px solid var(--color-mint);
  outline-offset: 3px;
}

.studio-canvas :deep(.vue-flow) {
  background: transparent;
  /* A held finger selects (long-press) rather than opening the browser's callout or text selection. */
  -webkit-touch-callout: none;
  user-select: none;
}

/*
 * Drag motion: the card being moved lifts (slightly larger, deeper shadow) and settles back with an
 * eased drop. The node itself follows the pointer with no transition, so only its content animates.
 * The duration tokens are 0 with reduced motion, so the lift then applies and clears at once.
 */
.studio-canvas :deep(.vue-flow__node > *) {
  transition:
    transform var(--cascade-duration-base) var(--cascade-ease-out),
    box-shadow var(--cascade-duration-base) var(--cascade-ease-out);
}
.studio-canvas :deep(.vue-flow__node.dragging > .arch-node),
.studio-canvas :deep(.vue-flow__node.dragging > .annotation:not([data-shape='arrow'])) {
  transform: scale(1.02);
  box-shadow: 0 12px 28px -8px rgb(20 38 28 / 0.28);
}
.studio-canvas :deep(.vue-flow__node.dragging) {
  z-index: 1000 !important;
}

/* Alignment guides fade in as a drag snaps to a neighbour's edge or centre. */
.snap-guide {
  animation: snap-in var(--cascade-duration-fast) var(--cascade-ease-out);
}
@keyframes snap-in {
  from {
    opacity: 0;
  }
}

/*
 * Connection points and arrow end handles: small round targets centred on their point. The
 * visible dot stays small; the ::before ring widens the pointer target to 24 px, and to 44 px
 * on touch screens.
 */
.connection-point,
.arrow-end-handle {
  width: 10px;
  height: 10px;
  margin: -5px 0 0 -5px;
  border-radius: 9999px;
  border: 2px solid var(--color-mint);
  background: var(--color-panel);
}

.connection-point-live,
.arrow-end-handle {
  cursor: crosshair;
  touch-action: none;
  transition: transform var(--cascade-duration-fast) var(--cascade-ease-out);
}

.connection-point-live::before,
.arrow-end-handle::before {
  content: '';
  position: absolute;
  inset: -7px;
  border-radius: 9999px;
}

/*
 * On touch screens a group frame takes no touches except on its name (and the rename field and
 * page link), so a finger dragging inside the frame pans the canvas; dragging the name moves the
 * group, because the touch bubbles to the frame's drag listener. The library sets the node's
 * pointer-events inline, hence !important.
 */
@media (pointer: coarse) {
  .studio-canvas :deep(.vue-flow__node-archGroup) {
    pointer-events: none !important;
  }
  .studio-canvas :deep(.vue-flow__node-archGroup :is(.group-drag-handle, input, button)) {
    pointer-events: auto;
  }
}

@media (pointer: coarse) {
  .connection-point-live::before,
  .arrow-end-handle::before {
    inset: -17px;
  }
}

.connection-point-live:hover,
.arrow-end-handle:hover {
  transform: scale(1.3);
}

.arrow-end-handle.attached {
  background: var(--color-mint);
}

/* Boundaries are a backdrop: pointer input reaches the pane (and drops resolve to components). */
.studio-canvas :deep(.vue-flow__node-archBoundary) {
  pointer-events: none;
}

/* An arrow's box only frames it; its stroke takes the pointer (see AnnotationNode). */
.studio-canvas :deep(.vue-flow__node.annotation-arrow) {
  pointer-events: none;
}

/*
 * The pointer says what a press on the canvas will do:
 * - a shape, frame or arrow is drawn by dragging: a crosshair, over components as well;
 * - text and notes go where they are clicked: the text cursor and a crosshair;
 * - an armed component kind is placed with a click: the copy pointer (an arrow with a plus);
 * - Pan drags the view: an open hand, closed while dragging;
 * - Connect mode picks components: a hand over them, and the plain pointer elsewhere, where a
 *   tap clears the source.
 * The library draws the pane's pointer on its `::before` overlay, so the rules cover that too.
 * Resize handles set their own pointers, which win over these inherited ones.
 */
.studio-canvas[data-tool="frame"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="frame"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="frame"] :deep(.vue-flow__node),
.studio-canvas[data-tool="rectangle"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="rectangle"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="rectangle"] :deep(.vue-flow__node),
.studio-canvas[data-tool="ellipse"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="ellipse"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="ellipse"] :deep(.vue-flow__node),
.studio-canvas[data-tool="diamond"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="diamond"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="diamond"] :deep(.vue-flow__node),
.studio-canvas[data-tool="arrow"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="arrow"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="arrow"] :deep(.vue-flow__node),
.studio-canvas[data-tool="note"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="note"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="note"] :deep(.vue-flow__node) {
  cursor: crosshair;
}

.studio-canvas[data-tool="text"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="text"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="text"] :deep(.vue-flow__node) {
  cursor: text;
}

.studio-canvas[data-tool="place"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="place"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="place"] :deep(.vue-flow__node) {
  cursor: copy;
}

.studio-canvas[data-tool="pan"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="pan"] :deep(.vue-flow__pane::before),
.studio-canvas[data-tool="pan"] :deep(.vue-flow__node) {
  cursor: grab;
}

.studio-canvas[data-tool="pan"] :deep(.vue-flow__pane.dragging),
.studio-canvas[data-tool="pan"] :deep(.vue-flow__pane.dragging::before) {
  cursor: grabbing;
}

.studio-canvas[data-tool="connect"] :deep(.vue-flow__pane),
.studio-canvas[data-tool="connect"] :deep(.vue-flow__pane::before) {
  cursor: default;
}

.studio-canvas[data-tool="connect"] :deep(.vue-flow__node-arch) {
  cursor: pointer;
}

/* The cursor is inherited: the inline text editor of a shape or note keeps the text cursor. */
.studio-canvas :deep(.vue-flow__node textarea) {
  cursor: text;
}

.studio-canvas :deep(.vue-flow__node-arch),
.studio-canvas :deep(.vue-flow__node-group) {
  border-radius: 0.5rem;
}

.studio-canvas :deep(.vue-flow__node:focus-visible) {
  outline: 2px solid var(--color-focus);
  outline-offset: 4px;
}

.studio-canvas :deep(.vue-flow__edge:focus-visible .vue-flow__edge-path) {
  stroke: var(--color-mint);
}

/*
 * The attribution sits in the bottom-right corner, just above the review group there (16 px inset
 * plus its 50 px height) in the wide canvas layout. On a phone the bottom edge holds the tool row
 * and the bottom bar, so it stays at the canvas's top right, under the plain header bar.
 */
.studio-canvas :deep(.vue-flow__attribution) {
  top: 0;
  bottom: auto;
}

@media (min-width: 640px) and (min-height: 500px) {
  .studio-canvas :deep(.vue-flow__attribution) {
    top: auto;
    bottom: 4.5rem;
    right: 1rem;
  }
}

/* Leave the attribution reachable below the floating canvas controls, in text that meets 4.5:1. */
.studio-canvas :deep(.vue-flow__attribution a) {
  display: inline-flex;
  min-height: 24px;
  align-items: center;
  color: var(--color-text-muted);
}

/* Compact, so it hides as little of the architecture as possible; the SVG scales to its viewBox. */
.studio-minimap :deep(.vue-flow__minimap-svg) {
  width: 10rem;
  height: 7rem;
}

.studio-minimap {
  /* Above the review and help group in the bottom right corner. */
  margin-bottom: 76px;
  background: var(--color-panel);
  border: 1px solid var(--color-line);
  border-radius: 0.5rem;
}
</style>
