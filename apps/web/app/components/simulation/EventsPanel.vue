<script setup lang="ts">
import type { CascadeDocument } from '@cascade/model'
import { useElementSize, useScroll } from '@vueuse/core'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { describeEvent, EVENT_GROUPS, kindInfo, type EventContext } from '~/simulation/eventCatalog'
import { EventFilterIndex } from '~/simulation/eventFilter'
import { formatClock } from '~/simulation/format'
import type { RunBuffer } from '~/simulation/runBuffer'
import { operationsOf } from '~/studio/documentEdits'
import { EDGE_KIND_LABEL } from '~/studio/connectionRules'

/**
 * The run's events up to the playback position, newest at the bottom, filtered by group and
 * component. Only the rows in view are rendered. While the list is scrolled to the bottom it
 * follows playback; scrolling up pins it.
 */
const props = defineProps<{
  doc: CascadeDocument
  buffer: RunBuffer | null
  cursor: number
  version: number
  /** No events exist for this run (a saved run keeps metrics only). */
  metricsOnly: boolean
}>()
const nodeFilter = defineModel<string>('node', { default: 'all' })

/** Two text lines per row: the event, then the component that recorded it. */
const ROW_HEIGHT = 44
const OVERSCAN = 8
const group = ref<string>('all')

const nodeIndex = computed(() => (nodeFilter.value === 'all' ? -1 : props.doc.nodes.findIndex(n => n.id === nodeFilter.value)))
const index = new EventFilterIndex()
const indexVersion = ref(0)

watch([() => props.buffer, () => props.version, group, nodeIndex], () => {
  index.update(props.buffer, { group: group.value, node: nodeIndex.value })
  indexVersion.value++
}, { immediate: true })

/** Number of matching events at or before the cursor. */
const visibleCount = computed(() => {
  void indexVersion.value
  return index.countUpTo(props.cursor)
})

const scroller = useTemplateRef<HTMLElement>('scroller')
const { height } = useElementSize(scroller)
const { y } = useScroll(scroller)
const following = ref(true)

function onScroll(): void {
  const element = scroller.value
  if (!element) return
  following.value = element.scrollTop + element.clientHeight >= element.scrollHeight - ROW_HEIGHT
}

watch(visibleCount, async () => {
  if (!following.value) return
  await nextTick()
  const element = scroller.value
  if (element) element.scrollTop = element.scrollHeight
})

const context = computed<EventContext>(() => {
  const names = new Map(props.doc.nodes.map(n => [n.id, n.name]))
  return {
    operationName: (node, operation) => {
      const model = props.doc.nodes[node]
      return model ? operationsOf(model)[operation]?.name : undefined
    },
    edgeLabel: (edge) => {
      const model = props.doc.edges[edge]
      return model ? `${EDGE_KIND_LABEL[model.kind]} ${names.get(model.source.nodeId)} → ${names.get(model.target.nodeId)}` : undefined
    },
  }
})

const rows = computed(() => {
  const buffer = props.buffer
  const total = visibleCount.value
  if (!buffer || total === 0) return { top: 0, bottom: 0, items: [] }
  // While following, the newest rows are in view whatever the last scroll event reported, so
  // rows never blank out between a growth of the list and the scroll that follows it.
  const top = following.value ? Math.max(0, total * ROW_HEIGHT - height.value + ROW_HEIGHT) : y.value
  const first = Math.max(0, Math.floor(top / ROW_HEIGHT) - OVERSCAN)
  const last = Math.min(total, Math.ceil((top + height.value) / ROW_HEIGHT) + OVERSCAN)
  const items = []
  for (let r = first; r < last; r++) {
    const i = index.at(r)
    const node = buffer.nodes[i]!
    const kind = buffer.kinds[i]!
    items.push({
      key: i,
      time: formatClock(buffer.times[i]!),
      component: node >= 0 ? props.doc.nodes[node]?.name ?? '' : '',
      category: kindInfo(kind).category,
      text: describeEvent(kind, node, buffer.edges[i]!, buffer.values[i]!, buffer.details[i]!, context.value),
    })
  }
  return { top: first * ROW_HEIGHT, bottom: (total - last) * ROW_HEIGHT, items }
})

const DOT = { request: 'bg-mint', event: 'bg-messaging', failure: 'bg-failure', recovery: 'bg-recovery' } as const
const TEXT = { request: 'text-text', event: 'text-text', failure: 'text-failure', recovery: 'text-recovery' } as const

const nodeOptions = computed(() => [{ value: 'all', label: 'All components' }, ...props.doc.nodes.map(n => ({ value: n.id, label: n.name }))])
const truncatedAt = computed(() => {
  void props.version
  const buffer = props.buffer
  return buffer?.eventsTruncated && buffer.eventCount > 0 ? formatClock(buffer.times[buffer.eventCount - 1]!) : null
})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-2">
    <div class="@container">
      <div class="grid grid-cols-1 gap-2 @sm:grid-cols-2">
        <Select v-model="group">
          <SelectTrigger
            class="h-8 w-full min-w-0"
            aria-label="Event type"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="option in EVENT_GROUPS"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select v-model="nodeFilter">
          <SelectTrigger
            class="h-8 w-full min-w-0"
            aria-label="Component"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="option in nodeOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
    <p
      v-if="truncatedAt"
      class="rounded-md border border-messaging/50 bg-messaging/10 px-3 py-2 text-xs text-text"
      role="status"
    >
      The event log is truncated after {{ truncatedAt }} to stay within browser memory. Metrics cover the whole run.
    </p>
    <div
      ref="scroller"
      class="min-h-40 flex-1 overflow-y-auto rounded-md border border-line"
      tabindex="0"
      role="region"
      aria-label="Event log"
      @scroll="onScroll"
    >
      <table class="w-full table-fixed border-collapse text-xs">
        <caption class="sr-only">
          Simulated events up to the playback position, oldest first
        </caption>
        <thead class="sticky top-0 z-10 bg-panel text-left text-text-muted">
          <tr class="h-8">
            <th
              scope="col"
              class="w-24 px-2 font-medium"
            >
              Time
            </th>
            <th
              scope="col"
              class="px-2 font-medium"
            >
              Event and component
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-if="rows.top > 0"
            :style="{ height: `${rows.top}px` }"
            aria-hidden="true"
          />
          <tr
            v-for="row in rows.items"
            :key="row.key"
            :style="{ height: `${ROW_HEIGHT}px` }"
            class="border-t border-line/60"
          >
            <td class="px-2 align-top pt-1.5 font-mono text-text-muted tabular-nums">
              {{ row.time }}
            </td>
            <td
              class="max-w-0 px-2 align-top pt-1.5"
              :title="`${row.text} · ${row.component}`"
            >
              <span
                class="flex items-center gap-1.5 font-medium"
                :class="TEXT[row.category]"
              >
                <span
                  class="inline-block size-1.5 shrink-0 rounded-full"
                  :class="DOT[row.category]"
                  aria-hidden="true"
                />
                <span class="truncate">{{ row.text }}</span>
              </span>
              <span class="block truncate pl-3 text-text-muted">{{ row.component }}</span>
            </td>
          </tr>
          <tr
            v-if="rows.bottom > 0"
            :style="{ height: `${rows.bottom}px` }"
            aria-hidden="true"
          />
        </tbody>
      </table>
      <p
        v-if="visibleCount === 0"
        class="p-4 text-center text-xs text-text-muted"
      >
        {{ props.metricsOnly
          ? 'Saved runs keep their metrics, not their events. Replay the run to see every event again.'
          : props.buffer ? 'No matching events yet.' : 'Run the simulation to see its events.' }}
      </p>
    </div>
    <FailureReasonLegend />
  </div>
</template>
