<script setup lang="ts">
import { provideEdgeLabelLayout } from '~/composables/useEdgeLabelLayout'
import type { CascadeDocument } from '@cascade/model'
import { ConnectionMode, MarkerType, VueFlow, type VueFlowInstance } from '@xyflow/vue'
import '@xyflow/vue/style.css'
import { useElementSize } from '@vueuse/core'
import { computed, markRaw, shallowRef, useTemplateRef, watch } from 'vue'
import ArchNode from '~/components/studio/ArchNode.vue'
import GroupNode from '~/components/studio/GroupNode.vue'
import { useMotionPreference } from '~/composables/useMotionPreference'
import { EdgeField, NodeField, type RunBuffer } from '~/simulation/runBuffer'
import { nodeRunStatus } from '~/simulation/nodeStatus'
import { undoBrowserScroll } from '~/studio/browserScroll'
import { isDescribedKind } from '~/studio/kindCatalog'
import { projectEdges, projectNodes, type ArchFlowNode, type FlowNode } from '~/studio/projection'
import LabEdge, { type LabEdgeData, type LabFlowEdge } from './LabEdge.vue'

/**
 * The simulated architecture, read-only. Node statuses, subtitles and edge flow are taken from
 * the metric rows of the displayed second; before a run they show the design as it is.
 */
const props = defineProps<{
  doc: CascadeDocument
  buffer: RunBuffer | null
  /** Displayed virtual time, µs. */
  cursor: number
  /** Changes whenever the buffer received data. */
  version: number
  animate: boolean
}>()
const zoom = defineModel<number>('zoom', { default: 1 })
const motion = useMotionPreference()
const emit = defineEmits<{ selectNode: [nodeId: string | null] }>()

const nodeTypes = { arch: markRaw(ArchNode), archGroup: markRaw(GroupNode) }
const edgeTypes = { lab: markRaw(LabEdge) }
provideEdgeLabelLayout()
const BREAKER = ['none', 'closed', 'open', 'halfOpen'] as const
const BREAKER_LABEL = { none: '', closed: '', open: ', circuit breaker open', halfOpen: ', circuit breaker half-open' } as const

const baseNodes = computed(() => projectNodes({ doc: props.doc, issues: [], validated: false, editable: false, previousNodes: new Map(), previousEdges: new Map() }))
const baseEdges = computed(() => projectEdges({ doc: props.doc, issues: [], validated: false, editable: false, previousNodes: new Map(), previousEdges: new Map() }))

const second = computed(() => Math.floor(props.cursor / 1_000_000))

function subtitle(index: number, s: number, buffer: RunBuffer): string | null {
  const node = props.doc.nodes[index]!
  const value = (field: number) => buffer.node(s, index, field)
  switch (node.kind) {
    case 'service':
    case 'worker': {
      const capacity = value(NodeField.Capacity)
      return capacity === 0 ? 'No workers available' : `${(value(NodeField.BusyAverageMilli) / 1000).toFixed(1)} / ${capacity} workers busy`
    }
    case 'database':
      return `${(value(NodeField.BusyAverageMilli) / 1000).toFixed(1)} / ${value(NodeField.Capacity)} connections`
    case 'broker':
      return `${(value(NodeField.QueueAverageMilli) / 1000).toFixed(0)} messages waiting`
    case 'trafficSource':
      return `${value(NodeField.Arrivals)} requests/s`
    default:
      return `${value(NodeField.Arrivals)} requests/s`
  }
}

const nodes = computed<FlowNode[]>(() => {
  void props.version
  const buffer = props.buffer
  if (!buffer || buffer.secondsReceived === 0) return baseNodes.value
  const s = Math.min(second.value, buffer.secondsReceived - 1)
  const index = new Map(props.doc.nodes.map((n, i) => [n.id, i]))
  const breakerOpenAt = new Set<number>()
  props.doc.edges.forEach((edge, e) => {
    if (buffer.edge(s, e, EdgeField.Breaker) === 2) breakerOpenAt.add(index.get(edge.source.nodeId)!)
  })
  return baseNodes.value.map((flowNode) => {
    if (flowNode.type !== 'arch') return flowNode
    const i = index.get(flowNode.id)!
    // The engine gives a described component a row of zeros, which are not measurements.
    if (isDescribedKind(props.doc.nodes[i]!.kind)) return { ...flowNode, data: { ...flowNode.data, subtitle: 'Not simulated' } }
    const status = nodeRunStatus(buffer, s, i, breakerOpenAt.has(i), false)
    const node: ArchFlowNode = { ...flowNode, data: { ...flowNode.data, status, subtitle: subtitle(i, s, buffer) ?? flowNode.data.subtitle } }
    node.ariaLabel = `${flowNode.data.name}, ${status.label}, ${node.data.subtitle}`
    return node
  })
})

const edges = computed<LabFlowEdge[]>(() => {
  void props.version
  const buffer = props.buffer
  const active = !!buffer && buffer.secondsReceived > 0
  const s = buffer ? Math.min(second.value, buffer.secondsReceived - 1) : 0
  return baseEdges.value.map((edge, e): LabFlowEdge => {
    const data: LabEdgeData = {
      // The simulator draws the architecture's own connections, never a cloud page's.
      kind: edge.data!.kind as LabEdgeData['kind'],
      label: edge.data!.label,
      count: active ? buffer.edge(s, e, EdgeField.Count) : 0,
      errors: active ? buffer.edge(s, e, EdgeField.Errors) : 0,
      breaker: active ? BREAKER[buffer.edge(s, e, EdgeField.Breaker)] ?? 'none' : 'none',
      faulted: active && (buffer.edge(s, e, EdgeField.Flags) & 1) !== 0,
      animate: props.animate,
      active,
    }
    return {
      id: edge.id,
      type: 'lab',
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle,
      targetHandle: edge.targetHandle,
      data,
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
      ariaLabel: active && data.kind !== 'draft' && data.kind !== 'uses'
        ? `${edge.ariaLabel}, ${data.count} per second${data.errors ? `, ${data.errors} failed` : ''}${BREAKER_LABEL[data.breaker]}`
        : edge.ariaLabel,
    }
  })
})

// The flow is bound two-way, as in the design canvas. Component cards expose only source-type
// handles (one per side); loose connection mode lets an edge end at one, as in the design canvas.
const flowNodes = shallowRef<FlowNode[]>([])
const flowEdges = shallowRef<LabFlowEdge[]>([])
watch(nodes, (value) => {
  flowNodes.value = value
}, { immediate: true })
watch(edges, (value) => {
  flowEdges.value = value
}, { immediate: true })

let flow: VueFlowInstance | null = null
const container = useTemplateRef<HTMLElement>('container')
const { width, height } = useElementSize(container)
const nodesReady = shallowRef(false)
let fittedFor = ''

function onInit(instance: VueFlowInstance): void {
  flow = instance
}

/**
 * Space the page's floating controls take along each edge, in pixels, so a fit keeps the
 * architecture in the area they leave clear: the project and run groups at the top (with the run
 * status line), which take a second row below 1280 px, and the playback and timeline group at the
 * bottom, which wraps above the zoom group below 1024 px. On a phone the header is a bar above the
 * canvas.
 */
function clearArea(paneWidth: number) {
  if (paneWidth < 640) return { top: '96px', bottom: '220px', left: '16px', right: '16px' } as const
  const top = paneWidth < 1280 ? '170px' : '110px'
  if (paneWidth < 1024) return { top, bottom: '230px', left: '32px', right: '32px' } as const
  return { top, bottom: '160px', left: '40px', right: '40px' } as const
}

function onBrowserScroll(event: Event): void {
  const { top, right, bottom, left } = clearArea(width.value)
  undoBrowserScroll(event, flow, { top: parseInt(top), right: parseInt(right), bottom: parseInt(bottom), left: parseInt(left) })
}

// Fit once per displayed document, after the nodes are initialized and the pane has a size. The
// resizable panels lay out after mount, so the pane is briefly zero-sized, and a fit computed
// then clamps to the minimum zoom; the extra frame lets the flow's own measurement catch up.
watch([nodesReady, width, height, () => `${props.doc.id}:${props.doc.nodes.length}`], ([ready, w, h, key]) => {
  if (fittedFor === key || !ready || !flow || w === 0 || h === 0 || props.doc.nodes.length === 0) return
  fittedFor = key
  requestAnimationFrame(() => void flow?.fitView({ padding: clearArea(w), maxZoom: 1 }))
})

// While a zoom requested by the control animates, the flow reports each intermediate level. Writing
// those back would restart the animation from there and stop it a step short, so they are ignored
// until it settles.
let zoomingTo: number | null = null
watch(zoom, (value) => {
  if (!flow || Math.abs(flow.getViewport().zoom - value) <= 0.001) return
  zoomingTo = value
  void flow.zoomTo(value, { duration: motion.reduced.value ? 0 : 120 }).finally(() => {
    if (zoomingTo === value) zoomingTo = null
  })
})

function onViewportChange(viewport: { zoom: number }): void {
  if (zoomingTo !== null) return
  const rounded = Math.round(viewport.zoom * 100) / 100
  if (rounded !== zoom.value) zoom.value = rounded
}
</script>

<template>
  <div
    ref="container"
    class="lab-canvas size-full"
    @scroll.capture="onBrowserScroll"
  >
    <VueFlow
      v-model:nodes="flowNodes"
      v-model:edges="flowEdges"
      :node-types="nodeTypes"
      :edge-types="edgeTypes"
      :connection-mode="ConnectionMode.Loose"
      :nodes-draggable="false"
      :nodes-connectable="false"
      :elements-selectable="true"
      :delete-key-code="null"
      :min-zoom="0.1"
      :max-zoom="2"
      color-mode="light"
      role="region"
      aria-label="Simulated architecture"
      @init="onInit"
      @nodes-initialized="nodesReady = true"
      @viewport-change="onViewportChange"
      @node-click="emit('selectNode', $event.node.type === 'arch' ? $event.node.id : null)"
      @pane-click="emit('selectNode', null)"
    />
  </div>
</template>

<style scoped>
.lab-canvas :deep(.vue-flow) {
  background: transparent;
}

/*
 * The attribution sits in the bottom-right corner, above the help button that floats there, from
 * the sm breakpoint. On a phone the run island fills the top edge, so it sits in the bottom row
 * instead, in the gap between the zoom group and the help button (58 px wide at 320 px).
 */
.lab-canvas :deep(.vue-flow__attribution) {
  bottom: 1.25rem;
  right: 3.875rem;
}

@media (min-width: 640px) {
  .lab-canvas :deep(.vue-flow__attribution) {
    bottom: 4.5rem;
    right: 1rem;
  }
}

/* Between the two breakpoints the bottom row wraps, so the playback bar is above the help button. */
@media (min-width: 640px) and (max-width: 1023.98px) {
  .lab-canvas :deep(.vue-flow__attribution) {
    bottom: 13rem;
  }
}

/* The library's default grey link is below 4.5:1 and 12 px tall; muted text and a 24 px target meet both. */
.lab-canvas :deep(.vue-flow__attribution a) {
  display: inline-flex;
  min-height: 24px;
  align-items: center;
  color: var(--color-text-muted);
}

.lab-canvas :deep(.vue-flow__node-arch),
.lab-canvas :deep(.vue-flow__node-group) {
  border-radius: 0.5rem;
}

.lab-canvas :deep(.vue-flow__node:focus-visible) {
  outline: 2px solid var(--color-focus);
  outline-offset: 4px;
}
</style>
