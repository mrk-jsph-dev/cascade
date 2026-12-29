<script setup lang="ts">
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from '@xyflow/vue'
import { SlidersHorizontal } from '@lucide/vue'
import { computed, inject } from 'vue'
import { useStudioContext } from '~/composables/useStudio'
import { canvasIdsOf } from '~/studio/cardIds'
import { SHIFTS } from '~/studio/shifts'
import { clearOfChips, type ArchEdgeData, type FlowEdge } from '~/studio/projection'
import { useEdgeLabel } from '~/composables/useEdgeLabelLayout'
import { useLineHops } from '~/composables/useLineHops'
import { labelCandidates, pathVertices } from '~/utils/edgeLabel'

/**
 * A connection: a rounded orthogonal path with an arrow at the target and a pill label naming its
 * protocol (HTTP, SQL, Publish, Consume, Cache). Asynchronous connections (publish, consume) are
 * dashed and draft connections are dotted with a "Draft" label, so the label and the stroke
 * pattern distinguish kinds without relying on color.
 * Validation problems are marked on the label with text as well as color.
 *
 * The label sits on the line, centred on the path's longest straight run (never on a bend), and
 * never wraps. When another label already holds that spot it moves along its own line; when two
 * connections of the same kind share the route, one pill names both, and a selected connection
 * always shows its own. The edge-label layer is painted below the nodes, so the label is lifted above them
 * (as the Edit action is) and stays readable where two cards sit close together.
 */
const props = defineProps<EdgeProps<FlowEdge>>()
const studio = useStudioContext()

// The Edit action sits in the edge-label layer, which the flow paints below its nodes; the z-index
// lifts it above a card that lies in front so it stays clickable.
function editConnection(event: MouseEvent): void {
  if (event.currentTarget instanceof HTMLElement) studio.connectionEditor.value = { edgeId: props.id, anchor: event.currentTarget }
}

// Every projected edge carries data; the flow's edge type marks it optional.
const data = computed<ArchEdgeData>(() => props.data ?? { kind: 'http', label: '', problem: null })

/** A connection between services is edited in the Details panel, not a popover; the other lines have nothing to edit. */
const inDetails = computed(() => data.value.kind === 'cloud')
/** Whether the line can be edited here: it is the only thing selected, and it has something to edit. */
const editable = computed(() => {
  const { nodes, lines } = canvasIdsOf(studio.selection.value)
  return data.value.kind !== 'wait' && data.value.kind !== 'runs' && nodes.length + lines.length === 1
})

const shifts = inject(SHIFTS, undefined)
const from = computed(() => shifts?.value.get(props.source))
const to = computed(() => shifts?.value.get(props.target))
const geometry = computed(() => getSmoothStepPath({
  sourceX: props.sourceX + (from.value?.x ?? 0),
  sourceY: props.sourceY + (from.value?.y ?? 0),
  sourcePosition: props.sourcePosition,
  targetX: props.targetX + (to.value?.x ?? 0),
  targetY: props.targetY + (to.value?.y ?? 0),
  targetPosition: props.targetPosition,
  borderRadius: 10,
}))

const line = useLineHops(() => geometry.value[0])

// The label, its Edit action and its chips stay clear of the cards' chips, and the canvas
// keeps it clear of every other connection's label.
const label = useEdgeLabel(
  () => props.id,
  () => data.value.label,
  () => labelCandidates(pathVertices(geometry.value[0])).map(point => clearOfChips(point, data.value.avoid ?? [])),
)
const labelPoint = computed(() => label.value.point)

const stroke = computed(() => props.selected
  ? 'var(--color-mint)'
  : data.value.problem === 'error' ? 'var(--color-failure)' : 'var(--color-line-strong)')

const ASYNC_KINDS: ReadonlySet<ArchEdgeData['kind']> = new Set(['publish', 'consume'])
/** Messages run along their line for a moment when one of its cards is chosen, to show which way they go. */
const flows = computed(() => ASYNC_KINDS.has(data.value.kind) && !!studio.selection.value.nodeIds?.some(id => id === props.source || id === props.target))
const dash = computed(() => data.value.kind === 'draft' ? '2 4' : ASYNC_KINDS.has(data.value.kind) ? '6 4' : undefined)
</script>

<template>
  <BaseEdge
    :id="props.id"
    :path="line!"
    :marker-end="props.markerEnd"
    :style="{ stroke, strokeWidth: props.selected ? 2 : 1.5, strokeDasharray: dash, animation: flows ? 'message-flow 0.7s linear 6' : undefined }"
    :interaction-width="16"
  />
  <EdgeLabelRenderer>
    <div
      v-if="data.label && (!label.hidden || props.selected)"
      class="nodrag nopan pointer-events-none absolute z-[1001] rounded-full border bg-panel px-2 py-0.5 text-2xs font-medium whitespace-nowrap text-text"
      :class="[data.kind === 'draft' ? 'border-dashed italic' : '', props.selected ? 'border-mint' : data.problem === 'error' ? 'border-failure' : data.problem === 'warning' ? 'border-messaging' : 'border-control-border']"
      :style="{ transform: `translate(-50%, -50%) translate(${labelPoint.x}px, ${labelPoint.y}px)` }"
      data-edge-label
      :data-line="props.id"
    >
      {{ data.label }}<span
        v-if="data.problem"
        class="ml-1"
        :class="data.problem === 'error' ? 'text-failure' : 'text-messaging'"
      >· {{ data.problem }}</span>
    </div>
    <button
      v-if="props.selected && editable"
      type="button"
      class="nodrag nopan pointer-events-auto absolute z-[1001] flex min-h-6 items-center gap-1 rounded-md border border-control-border bg-panel px-2 text-2xs font-medium text-text shadow-sm hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
      :style="{ transform: `translate(-50%, -100%) translate(${labelPoint.x}px, ${labelPoint.y - 14}px)` }"
      :aria-label="data.label ? `Edit connection ${data.label}` : 'Edit connection'"
      :aria-haspopup="inDetails ? undefined : 'dialog'"
      :aria-controls="inDetails ? 'design-details' : undefined"
      :aria-expanded="inDetails ? undefined : studio.connectionEditor.value?.edgeId === props.id"
      data-edit-connection
      @click="editConnection"
    >
      <SlidersHorizontal
        class="size-3"
        aria-hidden="true"
      />Edit
    </button>
    <div
      v-if="data.chips?.length"
      class="nodrag nopan pointer-events-none absolute z-[1001] flex w-max max-w-[240px] flex-col items-center gap-1"
      :style="{ transform: `translate(-50%, 0) translate(${labelPoint.x}px, ${labelPoint.y + 14}px)` }"
    >
      <DesignChip
        v-for="chip in data.chips"
        :key="chip.key"
        :label="chip.label"
        :tone="chip.tone"
      />
    </div>
  </EdgeLabelRenderer>
</template>
