<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { EventKind, kindInfo } from '~/simulation/eventCatalog'
import { formatClock } from '~/simulation/format'
import { NodeField, type RunBuffer } from '~/simulation/runBuffer'

/**
 * The run's timeline: a slider over virtual time, showing how far the engine has computed, the
 * playback position, a tick for every fault and circuit-breaker transition, and failure density
 * per second (bar height = share of client requests that failed in that second).
 */
const props = defineProps<{
  buffer: RunBuffer | null
  cursor: number
  duration: number
  version: number
  computedMicros: number
}>()
const emit = defineEmits<{ seek: [micros: number] }>()

const track = useTemplateRef<HTMLElement>('track')

const TICK_KINDS = new Set<number>([EventKind.FaultActivated, EventKind.FaultRecovered, EventKind.BreakerOpened, EventKind.BreakerHalfOpened, EventKind.BreakerClosed])
const MAX_TICKS = 400

const percent = (micros: number) => (props.duration === 0 ? 0 : Math.min(100, (micros / props.duration) * 100))

const ticks = computed(() => {
  void props.version
  const buffer = props.buffer
  const result: Array<{ left: number, category: string, key: number }> = []
  if (!buffer) return result
  for (let i = 0; i < buffer.eventCount && result.length < MAX_TICKS; i++) {
    const kind = buffer.kinds[i]!
    if (TICK_KINDS.has(kind)) result.push({ left: percent(buffer.times[i]!), category: kindInfo(kind).category, key: i })
  }
  return result
})

const failureBars = computed(() => {
  void props.version
  const buffer = props.buffer
  if (!buffer) return []
  const bars: Array<{ left: number, width: number, height: number, second: number }> = []
  for (let s = 0; s < buffer.secondsReceived; s++) {
    const failed = buffer.node(s, -1, NodeField.Errors)
    const finished = failed + buffer.node(s, -1, NodeField.Completions)
    if (failed === 0 || finished === 0) continue
    bars.push({ left: percent(s * 1_000_000), width: 100 / buffer.seconds, height: Math.max(15, (failed / finished) * 100), second: s })
  }
  return bars
})

function seekToPointer(event: PointerEvent): void {
  const rect = track.value?.getBoundingClientRect()
  if (!rect || rect.width === 0) return
  emit('seek', Math.round(((event.clientX - rect.left) / rect.width) * props.duration))
}

function onPointerDown(event: PointerEvent): void {
  if (!props.buffer) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  seekToPointer(event)
}

function onPointerMove(event: PointerEvent): void {
  if ((event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) seekToPointer(event)
}

function onKeydown(event: KeyboardEvent): void {
  const steps: Record<string, number> = { ArrowRight: 1e6, ArrowUp: 1e6, ArrowLeft: -1e6, ArrowDown: -1e6, PageUp: 1e7, PageDown: -1e7 }
  if (event.key in steps) emit('seek', props.cursor + steps[event.key]!)
  else if (event.key === 'Home') emit('seek', 0)
  else if (event.key === 'End') emit('seek', props.duration)
  else return
  event.preventDefault()
  event.stopPropagation()
}

const CATEGORY_CLASS: Record<string, string> = { failure: 'bg-failure', recovery: 'bg-recovery', event: 'bg-messaging', request: 'bg-mint' }
</script>

<template>
  <div
    ref="track"
    class="relative h-8 cursor-pointer touch-none rounded-md select-none"
    role="slider"
    tabindex="0"
    aria-label="Timeline"
    :aria-valuemin="0"
    :aria-valuemax="Math.round(props.duration / 1000)"
    :aria-valuenow="Math.round(props.cursor / 1000)"
    :aria-valuetext="props.buffer ? formatClock(props.cursor) : 'No run to show yet'"
    :aria-disabled="props.buffer ? undefined : 'true'"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @keydown="onKeydown"
  >
    <div class="absolute inset-x-0 top-1.5 h-1.5 rounded-full bg-elevated" />
    <div
      class="absolute top-1.5 left-0 h-1.5 rounded-full bg-line-strong"
      :style="{ width: `${percent(props.computedMicros)}%` }"
    />
    <div
      class="absolute top-1.5 left-0 h-1.5 rounded-full bg-mint"
      :style="{ width: `${percent(props.cursor)}%` }"
    />
    <div
      class="absolute top-0 size-4.5 -translate-x-1/2 rounded-full border-2 border-canvas bg-mint shadow"
      :style="{ left: `${percent(props.cursor)}%` }"
      aria-hidden="true"
    />
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 h-3"
      aria-hidden="true"
    >
      <span
        v-for="bar in failureBars"
        :key="bar.second"
        class="absolute bottom-0 bg-failure/60"
        :style="{ left: `${bar.left}%`, width: `max(1px, ${bar.width}%)`, height: `${bar.height}%` }"
      />
      <span
        v-for="tick in ticks"
        :key="tick.key"
        class="absolute bottom-0 h-full w-0.5"
        :class="CATEGORY_CLASS[tick.category]"
        :style="{ left: `${tick.left}%` }"
      />
    </div>
  </div>
</template>
