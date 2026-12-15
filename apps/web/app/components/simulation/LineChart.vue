<script setup lang="ts">
import { computed } from 'vue'
import { formatSeconds } from '~/simulation/format'

export interface ChartSeries {
  label: string
  values: readonly number[]
  tone: 'mint' | 'failure' | 'messaging' | 'storage'
}

/**
 * Line chart of per-second values over a run, drawn as SVG. The x axis spans the whole scenario
 * (seconds); series end where the data received so far ends. A vertical line marks the playback
 * position. The image has a text alternative summarizing the latest values.
 */
const props = defineProps<{
  series: readonly ChartSeries[]
  seconds: number
  cursorSecond: number
  format: (value: number) => string
  label: string
}>()

const WIDTH = 300
const HEIGHT = 120
const PAD = { left: 40, right: 6, top: 6, bottom: 18 }
const plotWidth = WIDTH - PAD.left - PAD.right
const plotHeight = HEIGHT - PAD.top - PAD.bottom
const TONE = { mint: 'var(--color-mint)', failure: 'var(--color-failure)', messaging: 'var(--color-messaging)', storage: 'var(--color-storage)' }

/** A round upper bound for the y axis: 1, 2 or 5 times a power of ten. */
function niceMax(value: number): number {
  if (value <= 0) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 5, 10].find(m => m * power >= value)!
  return step * power
}

const yMax = computed(() => niceMax(Math.max(0, ...props.series.flatMap(s => s.values))))
// The x axis spans [0, seconds]; the value of second s is drawn at the middle of its bucket.
const x = (time: number) => PAD.left + (props.seconds <= 0 ? 0 : (time / props.seconds) * plotWidth)
const y = (value: number) => PAD.top + plotHeight - (value / yMax.value) * plotHeight

const paths = computed(() => props.series.map(s => ({
  label: s.label,
  stroke: TONE[s.tone],
  d: s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i + 0.5).toFixed(1)},${y(v).toFixed(1)}`).join(''),
})))

const yTicks = computed(() => [0, 0.5, 1].map(f => ({ value: yMax.value * f, y: y(yMax.value * f) })))
const xTicks = computed(() => {
  const count = 5
  return Array.from({ length: count }, (_, i) => ({
    second: Math.round((i / (count - 1)) * props.seconds),
    anchor: i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle',
  }))
})

const description = computed(() => props.series
  .map((s) => {
    const latest = s.values[Math.min(props.cursorSecond, s.values.length - 1)]
    return latest === undefined ? `${s.label}: no data` : `${s.label}: ${props.format(latest)} at ${formatSeconds(Math.min(props.cursorSecond, s.values.length - 1))}`
  })
  .join('; '))
</script>

<template>
  <svg
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    class="h-auto w-full"
    role="img"
    :aria-label="`${props.label}. ${description}`"
  >
    <g
      class="text-text-muted"
      font-size="9"
      fill="currentColor"
    >
      <template
        v-for="tick in yTicks"
        :key="tick.value"
      >
        <line
          :x1="PAD.left"
          :x2="WIDTH - PAD.right"
          :y1="tick.y"
          :y2="tick.y"
          stroke="var(--color-line)"
          stroke-width="0.5"
        />
        <text
          :x="PAD.left - 4"
          :y="tick.y + 3"
          text-anchor="end"
        >{{ props.format(tick.value) }}</text>
      </template>
      <text
        v-for="tick in xTicks"
        :key="tick.second"
        :x="x(tick.second)"
        :y="HEIGHT - 4"
        :text-anchor="tick.anchor"
      >{{ formatSeconds(tick.second) }}</text>
    </g>
    <path
      v-for="path in paths"
      :key="path.label"
      :d="path.d"
      fill="none"
      :stroke="path.stroke"
      stroke-width="1.5"
      stroke-linejoin="round"
    />
    <line
      v-if="props.seconds > 0"
      :x1="x(props.cursorSecond + 0.5)"
      :x2="x(props.cursorSecond + 0.5)"
      :y1="PAD.top"
      :y2="PAD.top + plotHeight"
      stroke="var(--color-text-muted)"
      stroke-width="0.75"
      stroke-dasharray="2 2"
    />
  </svg>
</template>
