<script setup lang="ts">
import type { NodeKind } from '@cascade/model'
import {
  Background, ConnectionMode, MarkerType, MiniMap, VueFlow,
  type Connection, type ConnectEndEvent, type NodeDragEvent, type SelectionChangeEvent, type VueFlowInstance,
} from '@xyflow/vue'
import '@xyflow/vue/style.css'
import { useElementSize } from '@vueuse/core'
import { computed, markRaw, shallowRef, useTemplateRef, watch } from 'vue'
import { toast } from 'vue-sonner'
import { EMPTY_SELECTION, useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { addNode, connect, moveNodes, nextFreePosition } from '~/studio/commands'
import { checkConnection } from '~/studio/connectionRules'
import { findNode, NODE_HEIGHT, NODE_WIDTH } from '~/studio/documentEdits'
import { NODE_KIND_INFO, PALETTE_DRAG_TYPE } from '~/studio/nodeKinds'
import { GROUP_NODE_PREFIX, projectEdges, projectNodes, type CanvasState, type FlowEdge, type FlowNode } from '~/studio/projection'
import ArchEdge from './ArchEdge.vue'
import ArchNode from './ArchNode.vue'
import GroupNode from './GroupNode.vue'

/**
 * The editable architecture canvas: a projection of the document (see studio/projection.ts).
 * The flow keeps only transient state (sizes, selection, positions mid-drag); every change to the
 * architecture is a command applied through the studio's store, after which the projection is
 * rebuilt from the new document.
 */
const zoom = defineModel<number>('zoom', { default: 1 })
const props = withDefaults(defineProps<{ minimap?: boolean }>(), { minimap: false })
const emit = defineEmits<{ announce: [message: string] }>()

const studio = useStudioContext()
const doc = useStudioDocument()

const nodeTypes = { arch: markRaw(ArchNode), archGroup: markRaw(GroupNode) }
const edgeTypes = { arch: markRaw(ArchEdge) }

const flowNodes = shallowRef<FlowNode[]>([])
const flowEdges = shallowRef<FlowEdge[]>([])
let flow: VueFlowInstance | null = null

const canvasState = <T extends CanvasState & { id: string }>(items: readonly T[]) => new Map(items.map(i => [i.id, i as CanvasState]))

function rebuild(): void {
  const input = {
    doc: doc.value,
    issues: studio.validation.report.value?.issues ?? [],
    validated: studio.validation.report.value !== null,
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

watch([doc, studio.validation.report, studio.editable], rebuild, { immediate: true })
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

function onDragStop({ nodes }: NodeDragEvent): void {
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
  ('id' in connection && connection.id !== undefined) || (studio.editable.value && connectionCheck(connection).ok)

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
  if (connectionState.isValid === true || !connectionState.fromNode) return
  let targetId = connectionState.toNode?.id
  if (!targetId) {
    const point = 'changedTouches' in event ? event.changedTouches[0] : event
    const element = point ? document.elementFromPoint(point.clientX, point.clientY) : null
    targetId = element?.closest('.vue-flow__node')?.getAttribute('data-id') ?? undefined
  }
  if (!targetId || targetId === connectionState.fromNode.id || targetId.startsWith(GROUP_NODE_PREFIX)) return
  const connection = { source: connectionState.fromNode.id, target: targetId }
  const check = connectionCheck(connection)
  if (check.ok && studio.editable.value) {
    onConnect({ ...connection, sourceHandle: null, targetHandle: null })
    return
  }
  if (!check.ok) {
    toast.error(check.reason)
    emit('announce', check.reason)
  }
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

// The first fit waits until the nodes are initialized and the canvas has a size. The resizable
// panels lay out after mount, so the pane is briefly zero-sized, and a fit computed then clamps
// to the minimum zoom. The extra frame lets the flow's own size measurement catch up.
const root = useTemplateRef<HTMLElement>('root')
const nodesReady = shallowRef(false)
const { width: paneWidth, height: paneHeight } = useElementSize(root)
let fitted = false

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
      :nodes-draggable="studio.editable.value"
      :nodes-connectable="studio.editable.value"
      :delete-key-code="null"
      :min-zoom="0.1"
      :max-zoom="2"
      :snap-to-grid="true"
      :snap-grid="[10, 10]"
      color-mode="dark"
      attribution-position="bottom-left"
      aria-label="Architecture canvas"
      @init="onInit"
      @nodes-initialized="onNodesInitialized"
      @selection-change="onSelectionChange"
      @node-drag-stop="onDragStop"
      @connect="onConnect"
      @connect-end="onConnectEnd"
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
        mask-color="rgb(20 25 29 / 0.7)"
        aria-label="Minimap"
        class="studio-minimap"
      />
    </VueFlow>
    <div
      v-if="empty"
      class="pointer-events-none absolute inset-0 grid place-items-center"
    >
      <StateMessage
        kind="empty"
        title="Start your architecture"
        :description="studio.editable.value
          ? 'Drag a component from the palette, or select one and press Enter to add it here.'
          : 'This architecture has no components yet.'"
      />
    </div>
  </div>
</template>

<style scoped>
.studio-canvas :deep(.vue-flow) {
  background: transparent;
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
