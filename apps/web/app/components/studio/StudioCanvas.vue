<script setup lang="ts">
import type { NodeKind } from '@cascade/model'
import {
  Background, ConnectionMode, MarkerType, MiniMap, VueFlow,
  type Connection, type ConnectEndEvent, type EdgeReconnectEndEvent, type EdgeReconnectEvent, type NodeMouseEvent, type NodeDragEvent, type SelectionChangeEvent, type VueFlowInstance,
} from '@xyflow/vue'
import '@xyflow/vue/style.css'
import { useElementSize, useEventListener } from '@vueuse/core'
import { computed, markRaw, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { toast } from 'vue-sonner'
import { shortcut } from '~/shell/shortcutCatalog'
import { EMPTY_SELECTION, useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { addNode, connect, connectAsDraft, moveNodes, nextFreePosition, reconnect } from '~/studio/commands'
import { checkConnection } from '~/studio/connectionRules'
import { findNode, NODE_HEIGHT, NODE_WIDTH } from '~/studio/documentEdits'
import { NODE_KIND_INFO, PALETTE_DRAG_TYPE } from '~/studio/nodeKinds'
import { GROUP_NODE_PREFIX, projectEdges, projectNodes, type CanvasAnnotations, type CanvasState, type FlowEdge, type FlowNode } from '~/studio/projection'
import ArchEdge from './ArchEdge.vue'
import ArchNode from './ArchNode.vue'
import BoundaryNode from './BoundaryNode.vue'
import GroupNode from './GroupNode.vue'

/**
 * The editable architecture canvas: a projection of the document (see studio/projection.ts).
 * The flow keeps only transient state (sizes, selection, positions mid-drag); every change to the
 * architecture is a command applied through the studio's store, after which the projection is
 * rebuilt from the new document.
 */
const zoom = defineModel<number>('zoom', { default: 1 })
const props = withDefaults(defineProps<{ minimap?: boolean, showIssues?: boolean, panMode?: boolean, annotations?: CanvasAnnotations }>(), { minimap: false, showIssues: false, annotations: undefined })
const emit = defineEmits<{ announce: [message: string], rename: [] }>()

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

function onDragStop({ nodes }: NodeDragEvent): void {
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
const isValidConnection = (connection: Connection | { id?: string, source: string, target: string }) =>
  ('id' in connection && connection.id !== undefined) || (studio.editable.value && (reconnecting || connectionCheck(connection).ok))

function onConnect(connection: Connection): void {
  const { command, edgeId } = connect(connection.source, connection.target)
  if (studio.execute(command)) {
    studio.select({ nodeIds: [], edgeIds: [edgeId] })
    emit('announce', 'Connected.')
  }
}

/**
 * Finishes a connection dropped on a component. The flow itself connects only when the pointer is
 * released over a handle; a drop on the rest of a card is resolved here from the element under the
 * pointer, so users can aim at the whole component. Refused connections are explained.
 */
function onConnectEnd({ event, connectionState }: ConnectEndEvent): void {
  if (reconnecting || connectionState.isValid === true || !connectionState.fromNode) return
  const targetId = droppedComponent(event, connectionState.toNode?.id)
  if (!targetId || targetId === connectionState.fromNode.id || targetId.startsWith(GROUP_NODE_PREFIX)) return
  const connection = { source: connectionState.fromNode.id, target: targetId }
  const check = connectionCheck(connection)
  if (check.ok && studio.editable.value) {
    onConnect({ ...connection, sourceHandle: null, targetHandle: null })
    return
  }
  if (!check.ok) {
    // A refused kind does not stop the user from recording that the two are related: the toast
    // offers a draft connection, whose meaning can be chosen later.
    const draft = studio.editable.value && connection.source !== connection.target
      ? { action: { label: 'Connect as draft', onClick: () => connectDraft(connection.source, connection.target) } }
      : undefined
    toast.error(check.reason, draft)
    emit('announce', draft ? `${check.reason} You can connect them as a draft instead.` : check.reason)
  }
}

function connectDraft(sourceId: string, targetId: string): void {
  const { command, edgeId } = connectAsDraft(sourceId, targetId)
  if (studio.execute(command)) {
    studio.select({ nodeIds: [], edgeIds: [edgeId] })
    emit('announce', 'Connected as a draft.')
  }
}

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
  moveEndpoint(edge.id, connection.source, connection.target)
}

function onReconnectEnd({ edge, event, handleType, connectionState }: EdgeReconnectEndEvent): void {
  reconnecting = false
  if (connectionState.isValid) return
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

/** Adds a component at `at`, or near the centre of the visible canvas. */
function add(kind: NodeKind, at?: { x: number, y: number }): void {
  let position = at
  if (!position && flow) {
    const rect = root.value?.getBoundingClientRect()
    const centre = rect ? flow.screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }) : { x: 0, y: 0 }
    position = nextFreePosition(doc.value, { x: Math.round(centre.x - NODE_WIDTH / 2), y: Math.round(centre.y - NODE_HEIGHT / 2) })
  }
  const { command, nodeId } = addNode(kind, position ?? nextFreePosition(doc.value))
  if (studio.execute(command)) {
    studio.select({ nodeIds: [nodeId], edgeIds: [] })
    emit('announce', `Added ${NODE_KIND_INFO[kind].label}.`)
  }
}

function onInit(instance: VueFlowInstance): void {
  flow = instance
  if (doc.value.nodes.length === 0) {
    const { x, y, zoom } = doc.value.layout.viewport
    void instance.setViewport({ x, y, zoom })
  }
}

const root = useTemplateRef<HTMLElement>('root')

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
  requestAnimationFrame(() => void flow?.fitView({ padding: 0.15, maxZoom: 1 }))
})

// The project bar's zoom control and the canvas (wheel, pinch) both change the zoom level.
watch(zoom, (value) => {
  if (flow && Math.abs(flow.getViewport().zoom - value) > 0.001) void flow.zoomTo(value, { duration: 120 })
})

function onViewportChange(viewport: { zoom: number }): void {
  const rounded = Math.round(viewport.zoom * 100) / 100
  if (rounded !== zoom.value) zoom.value = rounded
}

watch(studio.reveal, (request) => {
  if (!request || !flow) return
  const nodeId = request.nodeId ?? (request.edgeId ? doc.value.edges.find(e => e.id === request.edgeId)?.source.nodeId : undefined)
  const position = doc.value.layout.nodes.find(p => p.nodeId === nodeId)
  if (position) void flow.setCenter(position.x + NODE_WIDTH / 2, position.y + NODE_HEIGHT / 2, { zoom: Math.max(flow.getViewport().zoom, 0.8), duration: 200 })
})

const empty = computed(() => doc.value.nodes.length === 0)

defineExpose({ add, fitView: () => flow?.fitView({ padding: 0.15, maxZoom: 1 }) })
</script>

<template>
  <div
    ref="root"
    class="studio-canvas relative size-full"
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
      :nodes-draggable="studio.editable.value && !props.panMode"
      :nodes-connectable="studio.editable.value && !props.panMode"
      :edges-reconnectable="studio.editable.value && !props.panMode"
      :elements-selectable="!props.panMode"
      :delete-key-code="null"
      :min-zoom="0.1"
      :max-zoom="2"
      :snap-to-grid="!freeDrag"
      :snap-grid="[10, 10]"
      color-mode="light"
      attribution-position="bottom-left"
      aria-label="Architecture canvas"
      @init="onInit"
      @nodes-initialized="onNodesInitialized"
      @selection-change="onSelectionChange"
      @node-double-click="onNodeDoubleClick"
      @node-drag="onNodeDrag"
      @node-drag-stop="onDragStop"
      @connect="onConnect"
      @connect-end="onConnectEnd"
      @reconnect-start="reconnecting = true"
      @reconnect="onReconnect"
      @reconnect-end="onReconnectEnd"
      @viewport-change="onViewportChange"
    >
      <Background
        :gap="20"
        :size="1.5"
        pattern-color="var(--color-grid-dot)"
      />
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
    <div
      v-if="empty"
      class="pointer-events-none absolute inset-0 grid place-items-center"
    >
      <StateMessage
        kind="empty"
        title="Start your architecture"
        :description="studio.editable.value
          ? 'Choose Add component to place the first item.'
          : 'This architecture has no components yet.'"
      />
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

/* Leave the attribution reachable below the floating canvas controls. */
.studio-canvas :deep(.vue-flow__attribution a) {
  display: inline-flex;
  min-height: 24px;
  align-items: center;
}

/* Compact, so it hides as little of the architecture as possible; the SVG scales to its viewBox. */
.studio-minimap :deep(.vue-flow__minimap-svg) {
  width: 10rem;
  height: 7rem;
}

.studio-minimap {
  background: var(--color-panel);
  border: 1px solid var(--color-line);
  border-radius: 0.5rem;
}
</style>
