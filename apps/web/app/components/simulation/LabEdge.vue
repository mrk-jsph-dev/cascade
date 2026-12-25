<script setup lang="ts">
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps, type Edge } from '@xyflow/vue'
import { useEdgeLabel } from '~/composables/useEdgeLabelLayout'
import { labelCandidates, labelTransform, pathVertices } from '~/utils/edgeLabel'
import type { ConnectionKind } from '~/studio/connectionRules'
import { computed } from 'vue'

export interface LabEdgeData extends Record<string, unknown> {
  kind: ConnectionKind
  label: string
  /** Requests or messages sent over the connection in the displayed second. */
  count: number
  errors: number
  breaker: 'none' | 'closed' | 'open' | 'halfOpen'
  faulted: boolean
  /** False when paused or when reduced motion is preferred. */
  animate: boolean
  /** Whether the run has data for the displayed second. */
  active: boolean
}

export type LabFlowEdge = Edge<LabEdgeData, 'lab'>

/**
 * A connection in the Simulation Lab. Traffic is drawn as dots moving along the path, spaced by
 * the real count of requests or messages in the displayed second: more traffic, denser dots, and
 * no dots without traffic. Failures tint the dots and the stroke. The label always states the
 * rate in text, which is what remains when motion is reduced. Draft connections and
 * those of described components are not simulated: they say so instead of showing a rate.
 */
const props = defineProps<EdgeProps<LabFlowEdge>>()

const data = computed<LabEdgeData>(() => props.data ?? { kind: 'http', label: '', count: 0, errors: 0, breaker: 'none', faulted: false, animate: false, active: false })

const geometry = computed(() => getSmoothStepPath({
  sourceX: props.sourceX,
  sourceY: props.sourceY,
  sourcePosition: props.sourcePosition,
  targetX: props.targetX,
  targetY: props.targetY,
  targetPosition: props.targetPosition,
  borderRadius: 10,
}))

// On the line, centred on its longest straight run, and lifted above the cards like the studio's
// labels, so a label never lands on a bend or under a card. The canvas places every label against the others, so two pills never overlap.
const label = useEdgeLabel(() => props.id, () => data.value.label, () => labelCandidates(pathVertices(geometry.value[0])))
const labelStyle = computed(() => ({ transform: labelTransform(label.value.point) }))

const failing = computed(() => data.value.count > 0 && data.value.errors * 2 >= data.value.count)
const stroke = computed(() => (data.value.breaker === 'open' || failing.value || data.value.faulted
  ? 'var(--color-failure)'
  : data.value.kind === 'publish' || data.value.kind === 'consume' ? 'var(--color-messaging)' : 'var(--color-line-strong)'))
const dotColor = computed(() => (failing.value ? 'var(--color-failure)' : data.value.kind === 'publish' || data.value.kind === 'consume' ? 'var(--color-messaging)' : 'var(--color-mint)'))

// Dot spacing in pixels: about 160 px at 1/s, tightening with the square root of the rate.
const gap = computed(() => Math.round(Math.min(160, Math.max(14, 160 / Math.sqrt(Math.max(1, data.value.count))))))

const breakerText = { none: '', closed: '', open: 'breaker open', halfOpen: 'breaker half-open' } as const
</script>

<template>
  <BaseEdge
    :id="props.id"
    :path="geometry[0]"
    :marker-end="props.markerEnd"
    :style="{ stroke, strokeWidth: data.breaker === 'open' ? 2 : 1.5, strokeDasharray: data.kind === 'draft' ? '2 4' : data.breaker === 'open' ? '6 4' : undefined }"
  />
  <path
    v-if="data.count > 0"
    :d="geometry[0]"
    class="lab-flow"
    :class="{ 'lab-flow-animated': data.animate }"
    :style="{ 'stroke': dotColor, 'strokeDasharray': `0 ${gap}`, '--lab-gap': `${gap}px`, 'animationDuration': `${gap / 60}s` }"
    aria-hidden="true"
  />
  <EdgeLabelRenderer>
    <div
      v-if="!label.hidden"
      class="nodrag nopan pointer-events-none absolute z-[1001] rounded-full border bg-panel px-2 py-0.5 text-2xs font-medium whitespace-nowrap text-text"
      :class="data.breaker === 'open' || failing ? 'border-failure' : 'border-control-border'"
      :style="labelStyle"
      data-edge-label
    >
      {{ data.label }}<span
        v-if="data.kind === 'draft' || data.kind === 'uses'"
        class="text-text-muted"
      > · not simulated</span><template v-else-if="data.active">
        <span class="font-mono text-text-muted"> · {{ data.count }}/s</span>
        <span
          v-if="data.errors > 0"
          class="font-mono text-failure"
        > · {{ data.errors }} failed</span>
        <span
          v-if="breakerText[data.breaker]"
          class="text-failure"
        > · {{ breakerText[data.breaker] }}</span>
      </template>
    </div>
  </EdgeLabelRenderer>
</template>

<style scoped>
.lab-flow {
  fill: none;
  stroke-width: 4px;
  stroke-linecap: round;
  pointer-events: none;
}

.lab-flow-animated {
  animation-name: lab-flow;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
}

@keyframes lab-flow {
  from {
    stroke-dashoffset: var(--lab-gap);
  }

  to {
    stroke-dashoffset: 0;
  }
}
</style>
