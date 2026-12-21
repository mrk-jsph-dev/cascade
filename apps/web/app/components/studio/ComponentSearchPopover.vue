<script setup lang="ts">
import type { NodeKind } from '@cascade/model'
import { useEventListener } from '@vueuse/core'
import { Info, Search } from '@lucide/vue'
import { computed, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { useStudioDocument } from '~/composables/useStudio'
import { searchComponents } from '~/studio/componentSearch'
import { createOutcome, type CreateOutcome } from '~/studio/createAndConnect'
import { findNode } from '~/studio/documentEdits'

/**
 * Component search at a point on the canvas: type to filter (an empty query lists every kind),
 * then Enter or a click places the chosen kind there. With `source` it is the create-and-connect
 * search for a connection released on empty canvas: Traffic source is left out, and each result
 * says what its connection would become before it is chosen. Escape, or a click elsewhere, places
 * nothing.
 */
const props = defineProps<{
  /** Where it opens, in pane pixels, and what had focus when it was asked for. */
  at: { x: number, y: number, opener?: Element | null }
  pane: { width: number, height: number }
  source?: string
}>()
const emit = defineEmits<{ choose: [kind: NodeKind], close: [] }>()
const doc = useStudioDocument()
const query = ref('')
const active = ref(0)
const root = useTemplateRef<HTMLElement>('root')
const input = useTemplateRef<HTMLInputElement>('input')
const id = useId()

const sourceName = computed(() => (props.source ? findNode(doc.value, props.source)?.name : undefined))
const result = computed(() => searchComponents(query.value))
const options = computed(() => result.value.items
  .filter(item => !props.source || item.kind !== 'trafficSource')
  .map(item => ({ ...item, outcome: props.source ? createOutcome(doc.value, props.source, item.kind) : undefined as CreateOutcome | undefined })))
watch(query, () => {
  active.value = 0
})

const WIDTH = 288
const MARGIN = 8
/** Kept inside the pane, below and right of the point where there is room. */
const style = computed(() => {
  const x = Math.min(Math.max(MARGIN, props.at.x), Math.max(MARGIN, props.pane.width - WIDTH - MARGIN))
  const y = Math.min(Math.max(MARGIN, props.at.y), Math.max(MARGIN, props.pane.height - 320 - MARGIN))
  return { width: `${Math.min(WIDTH, props.pane.width - 2 * MARGIN)}px`, transform: `translate(${Math.round(x)}px, ${Math.round(y)}px)` }
})

// Hover follows `pointermove`, not `pointerenter`: the search opens under a resting pointer, and
// Chromium fires enter events when options re-render beneath it, which would take the active
// option away from the arrow keys.
function choose(index: number): void {
  const option = options.value[index]
  if (!option || option.outcome?.action === 'refuse') return
  emit('choose', option.kind)
}

function onKeydown(event: KeyboardEvent): void {
  const count = options.value.length
  if (event.key === 'ArrowDown' && count) active.value = (active.value + 1) % count
  else if (event.key === 'ArrowUp' && count) active.value = (active.value - 1 + count) % count
  else if (event.key === 'Enter') choose(active.value)
  else if (event.key === 'Escape') emit('close')
  else return
  event.preventDefault()
  event.stopPropagation()
}

// This component is a lazily loaded chunk, so it can mount well after it was asked for. Focus moves
// into it only if the visitor has not moved focus elsewhere in the meantime.
onMounted(() => {
  const focused = globalThis.document.activeElement
  if (!focused || focused === globalThis.document.body || focused === props.at.opener) input.value?.focus()
})
useEventListener(globalThis.window, 'pointerdown', (event: PointerEvent) => {
  if (!(event.target instanceof Node && root.value?.contains(event.target))) emit('close')
}, { capture: true })
</script>

<template>
  <div
    ref="root"
    role="dialog"
    :aria-label="sourceName ? `Add a component connected to ${sourceName}` : 'Add a component here'"
    class="nodrag nopan nowheel absolute top-0 left-0 z-20 overflow-hidden rounded-xl border border-control-border/60 bg-panel shadow-lg"
    :style="style"
    data-testid="component-search"
  >
    <p
      v-if="sourceName"
      class="border-b border-line px-3 py-2 text-xs text-text-muted"
    >
      Add a component connected to <span class="font-semibold text-text">{{ sourceName }}</span>
    </p>
    <div class="relative p-2">
      <Search
        class="pointer-events-none absolute top-1/2 left-5 size-4 -translate-y-1/2 text-text-muted"
        aria-hidden="true"
      />
      <input
        ref="input"
        v-model="query"
        type="text"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded="true"
        aria-autocomplete="list"
        :aria-controls="`${id}-list`"
        :aria-activedescendant="options[active] ? `${id}-${options[active]!.kind}` : undefined"
        :aria-describedby="`${id}-hint`"
        aria-label="Component to place"
        placeholder="Search components…"
        autocomplete="off"
        class="h-9 w-full rounded-md border border-control-border bg-panel pr-2 pl-9 text-sm text-text outline-none focus-visible:border-mint focus-visible:ring-2 focus-visible:ring-mint/30"
        @keydown="onKeydown"
      >
    </div>
    <p
      :id="`${id}-hint`"
      class="text-xs text-text-muted"
      :class="result.hint ? 'mx-2 mb-2 flex gap-2 rounded-md border border-line bg-elevated p-2' : 'sr-only'"
      aria-live="polite"
    >
      <Info
        v-if="result.hint"
        class="mt-px size-3.5 shrink-0"
        aria-hidden="true"
      />
      <span>{{ result.hint }}</span>
    </p>
    <ul
      :id="`${id}-list`"
      role="listbox"
      aria-label="Components"
      class="max-h-64 overflow-y-auto px-1 pb-1"
    >
      <li
        v-for="(option, index) in options"
        :id="`${id}-${option.kind}`"
        :key="option.kind"
        role="option"
        :aria-selected="index === active"
        :aria-disabled="option.outcome?.action === 'refuse' || undefined"
        :data-kind="option.kind"
        class="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        :class="index === active ? 'bg-mint-soft' : 'hover:bg-elevated'"
        @pointermove="active = index"
        @click="choose(index)"
      >
        <component
          :is="option.icon"
          class="size-5 shrink-0 text-text-muted"
          aria-hidden="true"
        />
        <span class="min-w-0">
          <span class="block font-semibold text-text">{{ option.label }}</span>
          <span
            v-if="option.outcome"
            class="block text-xs text-text-muted"
          >{{ option.outcome.label }}</span>
        </span>
      </li>
      <li
        v-if="options.length === 0"
        class="px-2 py-3 text-xs text-text-muted"
      >
        Nothing matches “{{ query.trim() }}”. Search by kind, such as service, database or broker.
      </li>
    </ul>
  </div>
</template>
