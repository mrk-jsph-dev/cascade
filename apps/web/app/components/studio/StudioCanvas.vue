<script setup lang="ts">
import type { NodeKind } from '@cascade/model'
import {
  ConnectionMode, MarkerType, MiniMap, VueFlow,
  type Connection, type ConnectEndEvent, type EdgeReconnectEndEvent, type EdgeReconnectEvent, type NodeMouseEvent, type NodeDragEvent, type SelectionChangeEvent, type VueFlowInstance,
} from '@xyflow/vue'
import '@xyflow/vue/style.css'
import { useElementSize, useEventListener, useMediaQuery } from '@vueuse/core'
import { computed, defineAsyncComponent, markRaw, nextTick, provide, shallowRef, useTemplateRef, watch } from 'vue'
import { Cable, Copy, Cpu, Group, ListChecks, PanelRight, Pencil, Trash2 } from '@lucide/vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { shortcut } from '~/shell/shortcutCatalog'
import { formatKeys, isApplePlatform } from '~/composables/useShortcuts'
import { EMPTY_SELECTION, useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { addNode, connect, connectAsDraft, moveNodes, nextFreePosition, reconnect, renameNode } from '~/studio/commands'
import { CONNECT_STATE, connectedMessage, connectPreview, DRAFT_CREATED_MESSAGE, resolveNewConnection, type ConnectPreview, type NewConnectionOutcome } from '~/studio/connectionIntent'
import { technologyUnavailableReason, type SelectionAction } from '~/studio/actionBar'
import { checkConnection } from '~/studio/connectionRules'
import { findNode, NODE_HEIGHT, NODE_WIDTH } from '~/studio/documentEdits'
import { NODE_KIND_INFO, PALETTE_DRAG_TYPE } from '~/studio/nodeKinds'
import { revealOffset, type PaneInsets } from '~/studio/reveal'
import { GROUP_NODE_PREFIX, projectEdges, projectNodes, type CanvasAnnotations, type CanvasState, type FlowEdge, type FlowNode } from '~/studio/projection'
import ArchEdge from './ArchEdge.vue'
import ArchNode from './ArchNode.vue'
import BoundaryNode from './BoundaryNode.vue'
import GroupNode from './GroupNode.vue'
// The welcome card shows only on an empty canvas, so its code loads on first use and stays out of
// the Design route's initial JavaScript.
const CanvasWelcome = defineAsyncComponent(() => import('./CanvasWelcome.vue'))
// The component search opens on `/`, a double-click or a connection released on empty canvas.
const ComponentSearchPopover = defineAsyncComponent(() => import('./ComponentSearchPopover.vue'))
const CanvasNameField = defineAsyncComponent(() => import('./CanvasNameField.vue'))

/**
 * The editable architecture canvas: a projection of the document (see studio/projection.ts).
 * The flow keeps only transient state (sizes, selection, positions mid-drag); every change to the
 * architecture is a command applied through the studio's store, after which the projection is
 * rebuilt from the new document.
 */
const zoom = defineModel<number>('zoom', { default: 1 })
/** Connect mode: tap a source, then a target. Dragging and selecting are off meanwhile. */
const connectMode = defineModel<boolean>('connectMode', { default: false })
const props = withDefaults(defineProps<{ minimap?: boolean, showIssues?: boolean, panMode?: boolean, annotations?: CanvasAnnotations }>(), { minimap: false, showIssues: false, annotations: undefined })
const emit = defineEmits<{
  announce: [message: string]
  rename: []
  /** A component's context menu requests; the page owns the panels and commands they open. */
  action: [action: SelectionAction, event?: MouseEvent]
  /** The context menu's Details: the page opens the sidebar's Details tab. */
  details: []
}>()

const studio = useStudioContext()
const doc = useStudioDocument()

const nodeTypes = { arch: markRaw(ArchNode), archGroup: markRaw(GroupNode), archBoundary: markRaw(BoundaryNode) }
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

function rebuild(): void {
  const input = {
    doc: doc.value,
    issues: props.showIssues ? studio.validation.report.value?.issues ?? [] : [],
    validated: props.showIssues && studio.validation.validated.value === doc.value,
    compact: true,
    annotations: props.annotations,
    editable: studio.editable.value,
    previousNodes: canvasState(flowNodes.value),
    previousEdges: canvasState(flowEdges.value),
  }
  flowNodes.value = projectNodes(input)
  flowEdges.value = projectEdges(input).map(edge => ({ ...edge, markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 } }))
  applySelection()
}

/** Mirrors the studio's selection onto the flow's `selected` flags. */
function applySelection(): void {
  const selection = studio.selection.value
  const nodes = new Set([...selection.nodeIds, ...(selection.groupId ? [`${GROUP_NODE_PREFIX}${selection.groupId}`] : [])])
  const edges = new Set(selection.edgeIds)
  if (flowNodes.value.some(n => !!n.selected !== nodes.has(n.id))) {
    flowNodes.value = flowNodes.value.map(n => (!!n.selected === nodes.has(n.id) ? n : { ...n, selected: nodes.has(n.id) }))
  }
  if (flowEdges.value.some(e => !!e.selected !== edges.has(e.id))) {
    flowEdges.value = flowEdges.value.map(e => (!!e.selected === edges.has(e.id) ? e : { ...e, selected: edges.has(e.id) }))
  }
}

watch([doc, studio.validation.report, studio.editable, () => props.showIssues, () => props.annotations], rebuild, { immediate: true })
watch(studio.selection, applySelection)

function onSelectionChange({ nodes, edges }: SelectionChangeEvent): void {
  const groups = nodes.filter(n => n.id.startsWith(GROUP_NODE_PREFIX))
  const next = {
    nodeIds: nodes.filter(n => !n.id.startsWith(GROUP_NODE_PREFIX)).map(n => n.id),
    edgeIds: edges.map(e => e.id),
    groupId: groups.length === 1 && nodes.length === 1 ? groups[0]!.id.slice(GROUP_NODE_PREFIX.length) : undefined,
  }
  const current = studio.selection.value
  const same = next.groupId === current.groupId
    && next.nodeIds.length === current.nodeIds.length && next.nodeIds.every(id => current.nodeIds.includes(id))
    && next.edgeIds.length === current.edgeIds.length && next.edgeIds.every(id => current.edgeIds.includes(id))
  if (!same) studio.select(next.nodeIds.length || next.edgeIds.length || next.groupId ? next : EMPTY_SELECTION)
}

/** Double-click on a connection selects it and opens its popover; a draft opens at its purpose. */
async function onEdgeDoubleClick({ edge }: { edge: { id: string } }): Promise<void> {
  if (props.panMode || connectMode.value) return
  studio.select({ nodeIds: [], edgeIds: [edge.id] })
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
  const node = findNode(doc.value, nodeId)
  const label = root.value?.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(nodeId)}"] [data-node-name]`)
  const pane = root.value?.getBoundingClientRect()
  if (!node || !label || !pane) return false
  const rect = label.getBoundingClientRect()
  const card = label.closest<HTMLElement>('.arch-node')!.getBoundingClientRect()
  renaming.value = {
    nodeId,
    name: node.name,
    box: { x: rect.left - pane.left - 8, y: rect.top - pane.top - 4, width: card.right - rect.left, height: rect.height + 8 },
  }
  return true
}

function onRename(name: string): void {
  const edit = renaming.value
  if (!edit) return
  if (studio.execute(renameNode(edit.nodeId, name))) emit('announce', `Renamed to ${name}.`)
}

async function endRename(): Promise<void> {
  const nodeId = renaming.value?.nodeId
  renaming.value = null
  await nextTick()
  if (nodeId) root.value?.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(nodeId)}"]`)?.focus()
}

function onNodeDoubleClick({ node }: NodeMouseEvent): void {
  if (!studio.editable.value || node.id.startsWith(GROUP_NODE_PREFIX)) return
  studio.select({ nodeIds: [node.id], edgeIds: [] })
  emit('rename')
}

function onNodeDrag({ node, nodes }: NodeDragEvent): void {
  if (freeDrag.value || !flow) return
  const moving = new Set(nodes.map(item => item.id))
  const viewport = flow.getViewport()
  const tolerance = 6 / viewport.zoom
  let snapX: number | undefined
  let snapY: number | undefined
  for (const position of doc.value.layout.nodes) {
    if (moving.has(position.nodeId)) continue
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

function onDragStop({ nodes }: NodeDragEvent): void {
  draggingNode.value = false
  guides.value = {}
  const moved = nodes.filter(n => !n.id.startsWith(GROUP_NODE_PREFIX)).map(n => ({ nodeId: n.id, x: n.position.x, y: n.position.y }))
  if (moved.length > 0) studio.execute(moveNodes(moved))
}

function connectionCheck(connection: { source: string, target: string }) {
  const source = findNode(doc.value, connection.source)
  const target = findNode(doc.value, connection.target)
  return source && target ? checkConnection(source, target, doc.value.edges) : { ok: false as const, reason: 'Connect two components.' }
}

// The flow also calls this for every edge it is given, not only for connections being drawn.
// Projected edges come from the document, which the store has already validated, and they are
// the only ones with an id; checking them would reject each one as a duplicate of itself.
// While a new connection is drawn, only the direction as drawn snaps to a handle; a reversed or
// draft drop is resolved when the pointer is released (onConnectEnd).
const isValidConnection = (connection: Connection | { id?: string, source: string, target: string }) =>
  ('id' in connection && connection.id !== undefined) || (studio.editable.value && (reconnecting || connectionCheck(connection).ok))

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
  preview.value = connectPreview(doc.value, nodeId)
}

function onConnect(connection: Connection): void {
  if (cancelled) return
  apply(resolveNewConnection(doc.value, connection.source, connection.target))
}

/**
 * Applies a resolved new connection: connects (possibly flipped), creates or selects a draft, or
 * explains a refusal. Every change is one undoable command, and each outcome is announced.
 */
function apply(outcome: NewConnectionOutcome): boolean {
  if (!studio.editable.value) return false
  switch (outcome.action) {
    case 'none':
      return false
    case 'refuse':
      toast.error(outcome.reason)
      emit('announce', outcome.reason)
      return false
    case 'selectDraft': {
      const message = 'These two components already have a draft connection. It is selected.'
      studio.select({ nodeIds: [], edgeIds: [outcome.edgeId] })
      toast(message)
      emit('announce', message)
      return true
    }
    case 'draft': {
      const { command, edgeId } = connectAsDraft(outcome.sourceId, outcome.targetId)
      if (!studio.execute(command)) return false
      studio.select({ nodeIds: [], edgeIds: [edgeId] })
      toast(DRAFT_CREATED_MESSAGE)
      emit('announce', DRAFT_CREATED_MESSAGE)
      return true
    }
    case 'connect': {
      const message = connectedMessage(doc.value, outcome)
      const { command, edgeId } = connect(outcome.sourceId, outcome.targetId)
      if (!studio.execute(command)) return false
      studio.select({ nodeIds: [], edgeIds: [edgeId] })
      if (outcome.flipped) toast(message)
      emit('announce', message)
      return true
    }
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
  if (targetId.startsWith(GROUP_NODE_PREFIX)) return
  apply(resolveNewConnection(doc.value, connectionState.fromNode.id, targetId))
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
  return false
}

/**
 * Placement armed by a kind key: a ghost card follows the pointer over the canvas, and the next
 * primary click places the component there. The click is taken in the capture phase, before the
 * flow sees it, so it neither starts a selection box nor selects what is under it; the click event
 * that follows is swallowed for the same reason.
 */
const armed = shallowRef<NodeKind | null>(null)
/** The pointer over the pane, in pane pixels, while placement is armed. */
const ghost = shallowRef<{ x: number, y: number } | null>(null)

function arm(kind: NodeKind): void {
  armed.value = kind
  emit('announce', `Placing ${NODE_KIND_INFO[kind].label}. Click where it goes, or press Enter to place it in the centre of the view. Escape cancels.`)
}

/** Places the armed component centred on a pane point, on the 10 px grid and clear of other cards. */
function placeAt(clientX: number, clientY: number): void {
  const kind = armed.value
  if (!kind || !flow) return
  armed.value = null
  ghost.value = null
  const point = flow.screenToFlowPosition({ x: clientX, y: clientY })
  const snap = (value: number) => Math.round(value / 10) * 10
  add(kind, nextFreePosition(doc.value, { x: snap(point.x - NODE_WIDTH / 2), y: snap(point.y - NODE_HEIGHT / 2) }))
}

/** Keyboard path: places the armed component in the visible area and focuses its card. */
async function placeArmed(): Promise<void> {
  const kind = armed.value
  if (!kind) return
  armed.value = null
  ghost.value = null
  if (!add(kind)) return
  await nextTick()
  const id = studio.selection.value.nodeIds[0]
  if (id) root.value?.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(id)}"]`)?.focus()
}

/**
 * The component search, open at a pane point. `source` makes it the create-and-connect search for
 * a connection released there. Focus returns to what had it when the search closes without a
 * choice; a choice selects the new component instead.
 */
const search = shallowRef<{ x: number, y: number, clientX: number, clientY: number, source?: string, opener: Element | null } | null>(null)
/** The last pointer position over the canvas, so `/` can open the search under the pointer. */
let lastPointer: { clientX: number, clientY: number } | null = null

function openSearch(at?: { clientX: number, clientY: number }, source?: string): void {
  const rect = root.value?.getBoundingClientRect()
  if (!rect || !studio.editable.value) return
  armed.value = null
  const point = at ?? lastPointer ?? { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
  search.value = { x: point.clientX - rect.left, y: point.clientY - rect.top, clientX: point.clientX, clientY: point.clientY, source, opener: globalThis.document.activeElement }
}

function closeSearch(): void {
  const opener = search.value?.opener
  search.value = null
  if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
}

/** Places the chosen kind centred on the search point, and connects it when the search has a source. */
async function chooseFromSearch(kind: NodeKind): Promise<void> {
  const open = search.value
  if (!open || !flow) return
  search.value = null
  const point = flow.screenToFlowPosition({ x: open.clientX, y: open.clientY })
  const snap = (value: number) => Math.round(value / 10) * 10
  const position = nextFreePosition(doc.value, { x: snap(point.x - NODE_WIDTH / 2), y: snap(point.y - NODE_HEIGHT / 2) })
  if (!open.source) {
    add(kind, position)
  }
  else {
    const { addAndConnect } = await import('~/studio/createAndConnect')
    const before = doc.value
    const { command, nodeId } = addAndConnect(kind, position, open.source)
    // A refused command (its source was deleted while the chunk loaded) is reported by execute;
    // focus goes back to where the search was opened from, as when it is closed.
    if (!studio.execute(command)) {
      if (open.opener instanceof HTMLElement && open.opener.isConnected) open.opener.focus()
      return
    }
    studio.select({ nodeIds: [nodeId], edgeIds: [] })
    reveal(position)
    const edge = doc.value.edges.find(item => !before.edges.some(old => old.id === item.id))
    const sourceName = findNode(doc.value, open.source)?.name ?? 'the component'
    const name = findNode(doc.value, nodeId)?.name ?? NODE_KIND_INFO[kind].label
    emit('announce', edge?.kind === 'draft'
      ? `Added ${name}. ${DRAFT_CREATED_MESSAGE}`
      : edge && edge.source.nodeId === nodeId
        ? `Added ${name} and connected ${name} → ${sourceName}, in the allowed direction.`
        : `Added ${name}, connected from ${sourceName}.`)
  }
  await nextTick()
  const id = studio.selection.value.nodeIds[0]
  if (id) root.value?.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(id)}"]`)?.focus()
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
  const selected = studio.selection.value.nodeIds
  if (selected.length === 1 && studio.editable.value) chooseSource(selected[0]!)
  else emit('announce', 'Connect mode. Tap the component to connect from.')
})

function chooseSource(nodeId: string): void {
  connectSource.value = nodeId
  preview.value = connectPreview(doc.value, nodeId)
  const name = findNode(doc.value, nodeId)?.name ?? 'the component'
  emit('announce', `Connecting from ${name}. Tap the component to connect it to.`)
}

function clearSource(): void {
  if (connectSource.value === null) return
  connectSource.value = null
  preview.value = null
  emit('announce', 'Source cleared. Tap the component to connect from.')
}

/** Connect mode: the first tap picks the source, the second the target; tapping the source again clears it. */
function onNodeClick({ node }: NodeMouseEvent): void {
  if (!connectMode.value || !studio.editable.value || node.id.startsWith(GROUP_NODE_PREFIX)) return
  const source = connectSource.value
  if (source === null) {
    chooseSource(node.id)
    return
  }
  if (source === node.id) {
    clearSource()
    return
  }
  if (apply(resolveNewConnection(doc.value, source, node.id))) {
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
  if (studio.execute(reconnect(edgeId, sourceId, targetId))) emit('announce', 'Reconnected.')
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
  if (!chosen || chosen.startsWith(GROUP_NODE_PREFIX)) return
  const fixedSource = handleType === 'source'
  moveEndpoint(edge.id, fixedSource ? edge.source : chosen, fixedSource ? chosen : edge.target)
}

function onDragOver(event: DragEvent): void {
  if (!studio.editable.value || !event.dataTransfer?.types.includes(PALETTE_DRAG_TYPE)) return
  event.preventDefault()
  event.dataTransfer.dropEffect = 'copy'
}

function onDrop(event: DragEvent): void {
  const kind = event.dataTransfer?.getData(PALETTE_DRAG_TYPE) as NodeKind | undefined
  if (!kind || !(kind in NODE_KIND_INFO) || !flow) return
  event.preventDefault()
  const point = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY })
  add(kind, { x: point.x - NODE_WIDTH / 2, y: point.y - NODE_HEIGHT / 2 })
}

/** Adds a component at `at`, or near the centre of the visible canvas. False when the edit was refused. */
function add(kind: NodeKind, at?: { x: number, y: number }): boolean {
  let position = at
  if (!position && flow) {
    // The search steps outward on a card-sized grid from the centre of the clear area, not of the
    // pane: anchored at the pane centre, the grid can leave no column fully inside the area.
    const rect = root.value?.getBoundingClientRect()
    const area = rect && visibleFlowArea(rect)
    const centre = area ? { x: area.x + area.width / 2, y: area.y + area.height / 2 } : { x: 0, y: 0 }
    position = nextFreePosition(doc.value, { x: Math.round(centre.x - NODE_WIDTH / 2), y: Math.round(centre.y - NODE_HEIGHT / 2) }, area)
  }
  const placed = position ?? nextFreePosition(doc.value)
  const { command, nodeId } = addNode(kind, placed)
  if (!studio.execute(command)) return false
  studio.select({ nodeIds: [nodeId], edgeIds: [] })
  reveal(placed)
  emit('announce', `Added ${NODE_KIND_INFO[kind].label}.`)
  return true
}

const phone = useMediaQuery('(max-width: 639px)')
/** From 1280 px the tool island fits between the top corner groups; below, it takes a second row. */
const oneTopRow = useMediaQuery('(min-width: 1280px)')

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
 * and the tool island with its hint line sit along the top: about 100 px, or 160 px below
 * 1280 px, where the island takes a second row. The zoom, history and review groups take about
 * 76 px along the bottom. On a phone the header is a bar above the canvas, and the tool island
 * sits just above the bottom groups, so the bottom band is the taller one.
 *
 * `forPlacement` also keeps clear of the left column, where the selection panel (288 px wide,
 * 16 px in) shows the card just added, or the library card stays open for the next one: a card
 * placed there automatically would be hidden at once. Only the automatic spot search uses it; a
 * card dropped or double-clicked into that column stays where the user put it, and a fit leaves
 * the column alone, because nothing is selected after it.
 */
const chromeInsets = (forPlacement = false): PaneInsets => phone.value
  ? { top: 12, right: 12, bottom: 130, left: 12 }
  : { top: oneTopRow.value ? 104 : 164, right: 20, bottom: 80, left: forPlacement ? 320 : 20 }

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
function fitClear(): void {
  const insets = chromeInsets()
  const px = (value: number) => `${value + 24}px` as const
  void flow?.fitView({ padding: { top: px(insets.top), right: px(insets.right), bottom: px(insets.bottom), left: px(insets.left) }, maxZoom: 1 })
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
  if (doc.value.nodes.length === 0) {
    const { x, y, zoom } = doc.value.layout.viewport
    void instance.setViewport({ x, y, zoom })
  }
}

const root = useTemplateRef<HTMLElement>('root')

useEventListener(root, 'pointerdown', () => {
  swallowClick = false
}, { capture: true })
useEventListener(root, 'click', (event) => {
  if (!swallowClick) return
  swallowClick = false
  event.stopPropagation()
}, { capture: true })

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
// A tab that becomes read-only, or a switch to the Pan tool or Connect mode, ends placement.
watch(() => [studio.editable.value, props.panMode, connectMode.value] as const, ([editable, pan, connecting]) => {
  if (armed.value && (!editable || pan || connecting)) armed.value = null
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
  const selection = studio.selection.value
  if (selection.edgeIds.length === 1 && selection.edgeIds[0] === edgeId && selection.nodeIds.length === 0) {
    const anchor = root.value?.querySelector<HTMLElement>('[data-edit-connection]')
    if (anchor) studio.connectionEditor.value = { edgeId, anchor }
    return
  }
  studio.select({ nodeIds: [], edgeIds: [edgeId] })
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
    && studio.selection.value.nodeIds.length > 0
}

function nudgeSelection(event: KeyboardEvent, dx: number, dy: number): void {
  // Vue Flow handles arrow keys on the wrapper by moving only its transient view.
  event.stopPropagation()
  const ids = new Set(studio.selection.value.nodeIds)
  const positions = flowNodes.value
    .filter(node => ids.has(node.id))
    .map(node => ({ nodeId: node.id, x: node.position.x + dx, y: node.position.y + dy }))
  const command = moveNodes(positions)
  if (studio.execute({ ...command, coalesceKey: `nudge:${[...ids].sort().join(',')}` })) emit('announce', 'Moved selection.')
}

useShortcut({ ...shortcut('studio.nudge-left'), when: canNudge, handler: event => nudgeSelection(event, -10, 0) })
useShortcut({ ...shortcut('studio.nudge-right'), when: canNudge, handler: event => nudgeSelection(event, 10, 0) })
useShortcut({ ...shortcut('studio.nudge-up'), when: canNudge, handler: event => nudgeSelection(event, 0, -10) })
useShortcut({ ...shortcut('studio.nudge-down'), when: canNudge, handler: event => nudgeSelection(event, 0, 10) })

// The first fit waits for both measured nodes and a non-zero viewport size.
const nodesReady = shallowRef(false)
const { width: paneWidth, height: paneHeight } = useElementSize(root)
// A blank sketch already has its viewport. Fit only a graph present when the canvas opens.
let fitted = doc.value.nodes.length === 0

function onNodesInitialized(): void {
  nodesReady.value = true
}

watch([nodesReady, paneWidth, paneHeight], ([ready, width, height]) => {
  if (fitted || !ready || !flow || width === 0 || height === 0) return
  fitted = true
  if (doc.value.nodes.length === 0) return
  requestAnimationFrame(fitClear)
})

// The project bar's zoom control and the canvas (wheel, pinch) both change the zoom level. While a
// zoom requested by the control animates, the flow reports each intermediate viewport; writing those
// back would restart the animation from the intermediate level and stop it a step short, so they
// are ignored until it settles.
let zoomingTo: number | null = null
watch(zoom, (value) => {
  if (!flow || Math.abs(flow.getViewport().zoom - value) <= 0.001) return
  zoomingTo = value
  void flow.zoomTo(value, { duration: 120 }).finally(() => {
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
  const nodeId = request.nodeId ?? (request.edgeId ? doc.value.edges.find(e => e.id === request.edgeId)?.source.nodeId : undefined)
  const position = doc.value.layout.nodes.find(p => p.nodeId === nodeId)
  if (position) void flow.setCenter(position.x + NODE_WIDTH / 2, position.y + NODE_HEIGHT / 2, { zoom: Math.max(flow.getViewport().zoom, 0.8), duration: 200 })
})

const empty = computed(() => doc.value.nodes.length === 0)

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
const menuNode = computed(() => (menu.value ? findNode(doc.value, menu.value.nodeId) : undefined))
let menuAction: (() => void) | undefined
/** A key combination as the menu shows it: ⌘D on Apple platforms, Ctrl+D elsewhere. */
const keyLabel = (keys: string) => formatKeys(keys).join(isApplePlatform() ? '' : '+')

function onNodeContextMenu({ event, node }: NodeMouseEvent): void {
  if (node.type !== 'arch' || props.panMode || connectMode.value) return
  event.preventDefault()
  const rect = root.value?.getBoundingClientRect()
  const point = 'clientX' in event ? event : { clientX: 0, clientY: 0 }
  studio.select({ nodeIds: [node.id], edgeIds: [] })
  menu.value = { nodeId: node.id, x: point.clientX - (rect?.left ?? 0), y: point.clientY - (rect?.top ?? 0) }
}

/** Runs once the menu has closed, so focus moves where the action sends it, not back to the anchor. */
function chooseFromMenu(action: () => void): void {
  menuAction = action
}
function onMenuCloseAutoFocus(event: Event): void {
  event.preventDefault()
  const nodeId = menu.value?.nodeId ?? studio.selection.value.nodeIds[0]
  const action = menuAction
  menuAction = undefined
  if (action) {
    action()
    return
  }
  if (nodeId) globalThis.document.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(nodeId)}"]`)?.focus()
}
const connectSourceName = computed(() => (connectSource.value ? findNode(doc.value, connectSource.value)?.name : undefined))

defineExpose({ add, arm, armed, placeArmed, openSearch, startRename, cancelPending, fitView: () => fitClear() })
</script>

<template>
  <div
    ref="root"
    class="studio-canvas relative size-full overflow-hidden"
    @keydown="onEdgeKeydown"
    @dragover="onDragOver"
    @drop="onDrop"
  >
    <VueFlow
      v-model:nodes="flowNodes"
      v-model:edges="flowEdges"
      :node-types="nodeTypes"
      :edge-types="edgeTypes"
      :connection-mode="ConnectionMode.Loose"
      :is-valid-connection="isValidConnection"
      :nodes-draggable="studio.editable.value && !props.panMode && !connectMode"
      :nodes-connectable="studio.editable.value && !props.panMode && !connectMode"
      :edges-reconnectable="studio.editable.value && !props.panMode && !connectMode"
      :elements-selectable="!props.panMode && !connectMode"
      :pan-on-drag="props.panMode ? true : PAN_BUTTONS"
      :selection-on-drag="!props.panMode && !connectMode"
      :selection-key-code="null"
      :multi-selection-key-code="MULTI_SELECT_KEYS"
      :zoom-on-double-click="false"
      :delete-key-code="null"
      :min-zoom="0.1"
      :max-zoom="2"
      :snap-to-grid="!freeDrag"
      :snap-grid="[10, 10]"
      color-mode="light"
      attribution-position="bottom-center"
      aria-label="Architecture canvas"
      @init="onInit"
      @nodes-initialized="onNodesInitialized"
      @selection-change="onSelectionChange"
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
      class="pointer-events-none absolute inset-y-0 z-1 border-l border-dashed border-mint"
      :style="{ left: `${guides.x}px` }"
    />
    <div
      v-if="guides.y !== undefined"
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 z-1 border-t border-dashed border-mint"
      :style="{ top: `${guides.y}px` }"
    />
    <DropdownMenu v-model:open="menuOpen">
      <DropdownMenuTrigger as-child>
        <span
          class="pointer-events-none absolute size-px"
          :style="menu ? { left: `${menu.x}px`, top: `${menu.y}px` } : { left: '0', top: '0' }"
          aria-hidden="true"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        v-if="menuNode"
        align="start"
        class="w-56"
        :aria-label="`Actions for ${menuNode.name}`"
        @close-auto-focus="onMenuCloseAutoFocus"
      >
        <DropdownMenuItem
          :disabled="!studio.editable.value"
          @select="chooseFromMenu(() => emit('action', 'rename'))"
        >
          <Pencil aria-hidden="true" /> Rename <DropdownMenuShortcut>{{ keyLabel('f2') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!studio.editable.value"
          @select="chooseFromMenu(() => emit('action', 'connect'))"
        >
          <Cable aria-hidden="true" /> Connect… <DropdownMenuShortcut>{{ keyLabel('c') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!!technologyUnavailableReason(menuNode)"
          @select="chooseFromMenu(() => emit('action', 'technology'))"
        >
          <Cpu aria-hidden="true" /> Technology
        </DropdownMenuItem>
        <DropdownMenuItem @select="chooseFromMenu(() => emit('action', 'requirements'))">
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
          <Copy aria-hidden="true" /> Duplicate <DropdownMenuShortcut>{{ keyLabel('mod+d') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          :disabled="!studio.editable.value"
          @select="chooseFromMenu(() => emit('action', 'group'))"
        >
          <Group aria-hidden="true" /> Group <DropdownMenuShortcut>{{ keyLabel('mod+g') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          :disabled="!studio.editable.value"
          @select="chooseFromMenu(() => emit('action', 'delete'))"
        >
          <Trash2 aria-hidden="true" /> Delete <DropdownMenuShortcut>{{ keyLabel('delete') }}</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <CanvasNameField
      v-if="renaming"
      :key="renaming.nodeId"
      :node-id="renaming.nodeId"
      :name="renaming.name"
      :box="renaming.box"
      @rename="onRename"
      @close="endRename"
    />
    <ComponentSearchPopover
      v-if="search"
      :at="search"
      :pane="{ width: paneWidth, height: paneHeight }"
      :source="search.source"
      @choose="chooseFromSearch"
      @close="closeSearch"
    />
    <div
      v-if="ghostStyle && armed"
      class="pointer-events-none absolute top-0 left-0 z-5 grid place-items-center rounded-lg border-2 border-dashed border-mint bg-panel/80 text-xs font-semibold text-text"
      :style="ghostStyle"
      aria-hidden="true"
      data-testid="placement-ghost"
    >
      {{ NODE_KIND_INFO[armed].label }}
    </div>
    <div
      v-if="armed"
      class="pointer-events-none absolute inset-x-2 top-16 z-6 flex justify-center"
    >
      <p
        class="max-w-full rounded-lg border border-mint/50 bg-panel px-3 py-1.5 text-sm text-text shadow-sm"
        data-testid="placement-banner"
      >
        <span class="font-semibold">Placing {{ NODE_KIND_INFO[armed].label }}:</span>
        click where it goes, or press Enter for the centre of the view. Escape cancels.
      </p>
    </div>
    <div
      v-if="connectMode"
      class="pointer-events-none absolute inset-x-2 top-16 z-6 flex justify-center"
    >
      <div
        class="pointer-events-auto flex max-w-full items-center gap-3 rounded-lg border border-mint/50 bg-panel py-1.5 pr-1.5 pl-3 text-sm text-text shadow-sm"
        data-testid="connect-mode-banner"
      >
        <p class="min-w-0">
          <span class="font-semibold">Connect mode:</span>
          {{ connectSourceName ? `tap the component to connect ${connectSourceName} to.` : 'tap the component to connect from.' }}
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
    <!-- The welcome steps aside while a component is being chosen or placed. -->
    <CanvasWelcome
      v-if="empty && studio.editable.value && !search && !armed"
      :compact="phone"
    />
    <div
      v-else-if="empty && !studio.editable.value"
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
.studio-canvas :deep(.vue-flow) {
  background: transparent;
}

/* Boundaries are a backdrop: pointer input reaches the pane (and drops resolve to components). */
.studio-canvas :deep(.vue-flow__node-archBoundary) {
  pointer-events: none;
}

.studio-canvas :deep(.vue-flow__node-arch),
.studio-canvas :deep(.vue-flow__node-group) {
  border-radius: 0.5rem;
}

.studio-canvas :deep(.vue-flow__node:focus-visible) {
  outline: 2px solid var(--color-mint);
  outline-offset: 4px;
}

.studio-canvas :deep(.vue-flow__edge:focus-visible .vue-flow__edge-path) {
  stroke: var(--color-mint);
}

/*
 * The attribution sits at the bottom centre, between the zoom and review groups. On a phone the
 * tool island takes that place, so it moves to the canvas's top right, clear of every control.
 */
@media (max-width: 639px) {
  .studio-canvas :deep(.vue-flow__attribution) {
    top: 0;
    bottom: auto;
    left: auto;
    right: 0;
    transform: none;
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
