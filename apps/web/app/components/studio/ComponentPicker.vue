<script setup lang="ts">
import type { NodeKind } from '@cascade/model'
import { Search } from '@lucide/vue'
import { computed, nextTick, onMounted, ref, useId } from 'vue'
import { searchComponents } from '~/studio/componentSearch'
import { PALETTE_DRAG_TYPE, PALETTE_GROUPS } from '~/studio/nodeKinds'

/**
 * The tool island's component picker: a small popover under the component button with a search
 * field and every kind as a compact tile, grouped as in the library. Choosing a tile (click,
 * Enter or Space) arms it for placement, as its number key does, so the next click on the canvas
 * places it; a tile can also be dragged onto the canvas. Enter in the search field chooses the
 * first match. The full library, with each kind's description, stays one step away.
 */
const emit = defineEmits<{ choose: [kind: NodeKind], library: [] }>()
const query = ref('')
const input = ref<HTMLInputElement>()
const id = useId()

const result = computed(() => searchComponents(query.value))
const sections = computed(() => PALETTE_GROUPS
  .map(group => ({ group, items: result.value.items.filter(item => item.group === group) }))
  .filter(section => section.items.length > 0))

onMounted(() => void nextTick(() => input.value?.focus()))

function chooseFirst(): void {
  const first = result.value.items[0]
  if (first) emit('choose', first.kind)
}

function onDragStart(event: DragEvent, kind: NodeKind): void {
  event.dataTransfer?.setData(PALETTE_DRAG_TYPE, kind)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
}
</script>

<template>
  <div
    class="grid w-[min(20rem,calc(100vw-2rem))] gap-2"
    data-testid="component-picker"
  >
    <div class="relative">
      <Search
        class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-text-muted"
        aria-hidden="true"
      />
      <input
        ref="input"
        v-model="query"
        type="search"
        aria-label="Search components"
        :aria-describedby="`${id}-count`"
        placeholder="Search components…"
        autocomplete="off"
        class="h-9 w-full rounded-lg border border-control-border bg-canvas pr-2 pl-8 transition-colors focus-visible:bg-panel text-sm text-text outline-none focus-visible:border-mint focus-visible:ring-2 focus-visible:ring-mint/30"
        @keydown.enter.prevent="chooseFirst"
      >
      <span
        :id="`${id}-count`"
        class="sr-only"
        aria-live="polite"
      >{{ result.items.length === 0 ? 'No components match.' : `${result.items.length} components.` }}</span>
    </div>
    <div class="grid max-h-[min(22rem,60vh)] gap-2 overflow-y-auto">
      <section
        v-for="section in sections"
        :key="section.group"
        :aria-label="section.group"
      >
        <h3 class="px-1 pb-1 text-2xs font-semibold tracking-wide text-text-muted uppercase">
          {{ section.group }}
        </h3>
        <div class="grid grid-cols-3 gap-1">
          <button
            v-for="item in section.items"
            :key="item.kind"
            type="button"
            draggable="true"
            :data-kind="item.kind"
            :title="item.description"
            class="tile flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-center text-xs leading-tight text-text transition-colors hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
            @click="emit('choose', item.kind)"
            @dragstart="onDragStart($event, item.kind)"
          >
            <component
              :is="item.icon"
              class="size-5 shrink-0 text-text-muted"
              aria-hidden="true"
            />
            <span>{{ item.label }}</span>
          </button>
        </div>
      </section>
      <p
        v-if="sections.length === 0"
        class="px-1 py-2 text-xs text-text-muted"
      >
        Nothing matches “{{ query.trim() }}”.
      </p>
    </div>
    <button
      type="button"
      class="justify-self-start rounded-sm px-1 text-xs font-semibold text-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-focus"
      @click="emit('library')"
    >
      All components, with descriptions
    </button>
  </div>
</template>
