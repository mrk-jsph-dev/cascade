<script setup lang="ts">
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from '@xyflow/vue'
import { computed } from 'vue'
import type { ArchEdgeData, FlowEdge } from '~/studio/projection'

/**
 * A connection: a rounded orthogonal path with an arrow at the target and a pill label naming its
 * protocol (HTTP, SQL, Publish, Consume, Cache). Asynchronous connections (publish, consume) are
 * dashed, so the label and the stroke pattern distinguish kinds without relying on color.
 * Validation problems are marked on the label with text as well as color.
 */
const props = defineProps<EdgeProps<FlowEdge>>()

// Every projected edge carries data; the flow's edge type marks it optional.
const data = computed<ArchEdgeData>(() => props.data ?? { kind: 'http', label: '', problem: null })

const geometry = computed(() => getSmoothStepPath({
  sourceX: props.sourceX,
  sourceY: props.sourceY,
  sourcePosition: props.sourcePosition,
  targetX: props.targetX,
  targetY: props.targetY,
  targetPosition: props.targetPosition,
  borderRadius: 10,
}))

const stroke = computed(() => props.selected
  ? 'var(--color-mint)'
  : data.value.problem === 'error' ? 'var(--color-failure)' : 'var(--color-line-strong)')

const ASYNC_KINDS: ReadonlySet<ArchEdgeData['kind']> = new Set(['publish', 'consume'])
const dash = computed(() => ASYNC_KINDS.has(data.value.kind) ? '6 4' : undefined)
</script>

<template>
  <BaseEdge
    :id="props.id"
    :path="geometry[0]"
    :marker-end="props.markerEnd"
    :style="{ stroke, strokeWidth: props.selected ? 2 : 1.5, strokeDasharray: dash }"
    :interaction-width="16"
  />
  <EdgeLabelRenderer>
    <div
      class="nodrag nopan pointer-events-none absolute rounded-full border bg-panel px-2 py-0.5 text-2xs font-medium text-text"
      :class="props.selected ? 'border-mint' : data.problem === 'error' ? 'border-failure' : data.problem === 'warning' ? 'border-messaging' : 'border-control-border'"
      :style="{ transform: `translate(-50%, -50%) translate(${geometry[1]}px, ${geometry[2]}px)` }"
    >
      {{ data.label }}<span
        v-if="data.problem"
        class="ml-1"
        :class="data.problem === 'error' ? 'text-failure' : 'text-messaging'"
      >· {{ data.problem }}</span>
    </div>
  </EdgeLabelRenderer>
</template>
