<script setup lang="ts">
import type { CascadeDocument } from '@cascade/model'
import { Activity, Clock, Cpu } from '@lucide/vue'
import { computed } from 'vue'
import { formatLatency, formatRate } from '~/simulation/format'
import { NodeField, type RunBuffer } from '~/simulation/runBuffer'
import { nodeRunStatus } from '~/simulation/nodeStatus'
import type { ChartSeries } from './LineChart.vue'

/**
 * Throughput, latency and worker status of the displayed second, each with its history. Values
 * come from the engine's per-second metric rows: throughput and latency from the clients row
 * (requests answered, end-to-end), workers from each service's and worker's own row.
 */
const props = defineProps<{
  doc: CascadeDocument
  buffer: RunBuffer | null
  cursor: number
  version: number
}>()

const available = computed(() => {
  void props.version
  return props.buffer?.secondsReceived ?? 0
})
const second = computed(() => Math.max(0, Math.min(Math.floor(props.cursor / 1_000_000), available.value - 1)))
const has = computed(() => available.value > 0)
const value = (node: number, field: number) => (props.buffer && has.value ? props.buffer.node(second.value, node, field) : 0)

const throughputSeries = computed<ChartSeries[]>(() => {
  void props.version
  const buffer = props.buffer
  if (!buffer) return []
  return [
    { label: 'Answered', values: buffer.series(-1, NodeField.Completions), tone: 'mint' },
    { label: 'Failed', values: buffer.series(-1, NodeField.Errors), tone: 'failure' },
  ]
})

const latencySeries = computed<ChartSeries[]>(() => {
  void props.version
  const buffer = props.buffer
  if (!buffer) return []
  return [
    { label: 'p50', values: buffer.series(-1, NodeField.P50), tone: 'mint' },
    { label: 'p95', values: buffer.series(-1, NodeField.P95), tone: 'messaging' },
  ]
})

const workers = computed(() => {
  void props.version
  const buffer = props.buffer
  return props.doc.nodes.flatMap((node, index) => {
    if (node.kind !== 'service' && node.kind !== 'worker') return []
    const capacity = buffer && has.value ? buffer.node(second.value, index, NodeField.Capacity) : node.spec.replicas * node.spec.concurrency
    const busy = buffer && has.value ? buffer.node(second.value, index, NodeField.BusyAverageMilli) / 1000 : 0
    const status = buffer && has.value ? nodeRunStatus(buffer, second.value, index, false, false) : null
    return [{ id: node.id, name: node.name, busy, capacity, utilization: capacity === 0 ? 0 : busy / capacity, status }]
  })
})

const seconds = computed(() => props.buffer?.seconds ?? 0)
</script>

<template>
  <!-- Columns follow the space the dock is given, not the window: in the sidebar the cards stack. -->
  <div class="@container min-h-0">
    <div class="grid grid-cols-1 gap-3 @3xl:grid-cols-3">
      <MetricCard
        title="Throughput"
        :icon="Activity"
        :value="has ? formatRate(value(-1, NodeField.Completions)) : '—'"
        unit="req/s answered"
      >
        <p class="text-xs text-text-muted">
          <span class="font-mono text-failure">{{ has ? value(-1, NodeField.Errors) : '—' }}</span> failed this second
        </p>
        <LineChart
          v-if="props.buffer"
          label="Requests answered and failed per second"
          :series="throughputSeries"
          :seconds="seconds"
          :cursor-second="second"
          :format="v => formatRate(v)"
        />
      </MetricCard>
      <MetricCard
        title="Latency"
        :icon="Clock"
        :value="has && value(-1, NodeField.Completions) > 0 ? formatLatency(value(-1, NodeField.P50)) : '—'"
        unit="median, end to end"
      >
        <p class="text-xs text-text-muted">
          p95 <span class="font-mono text-text">{{ has && value(-1, NodeField.Completions) > 0 ? formatLatency(value(-1, NodeField.P95)) : '—' }}</span>
          · p99 <span class="font-mono text-text">{{ has && value(-1, NodeField.Completions) > 0 ? formatLatency(value(-1, NodeField.P99)) : '—' }}</span>
        </p>
        <LineChart
          v-if="props.buffer"
          label="Median and 95th-percentile latency per second"
          :series="latencySeries"
          :seconds="seconds"
          :cursor-second="second"
          :format="v => formatLatency(v)"
        />
      </MetricCard>
      <MetricCard
        title="Worker status"
        :icon="Cpu"
        :value="String(workers.length)"
        :unit="workers.length === 1 ? 'service' : 'services and workers'"
      >
        <ul class="flex flex-col gap-2">
          <li
            v-for="worker in workers"
            :key="worker.id"
            class="grid grid-cols-[minmax(0,1fr)_auto_4rem] items-center gap-2 text-xs"
          >
            <span class="truncate text-text">{{ worker.name }}</span>
            <span class="font-mono text-text-muted tabular-nums">{{ worker.busy.toFixed(1) }} / {{ worker.capacity }}</span>
            <span
              class="h-1.5 overflow-hidden rounded-full bg-elevated"
              role="meter"
              :aria-label="`${worker.name} worker utilization`"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-valuenow="Math.round(worker.utilization * 100)"
              :aria-valuetext="`${Math.round(worker.utilization * 100)} percent${worker.status ? `, ${worker.status.label}` : ''}`"
            >
              <span
                class="block h-full rounded-full"
                :class="worker.status?.kind === 'failed' ? 'bg-failure' : worker.utilization >= 0.9 ? 'bg-messaging' : 'bg-mint'"
                :style="{ width: `${Math.min(100, worker.utilization * 100)}%` }"
              />
            </span>
          </li>
          <li
            v-if="workers.length === 0"
            class="text-xs text-text-muted"
          >
            This architecture has no services or workers.
          </li>
        </ul>
      </MetricCard>
    </div>
  </div>
</template>
