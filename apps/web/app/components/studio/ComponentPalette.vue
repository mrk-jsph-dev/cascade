<script setup lang="ts">
import type { NodeKind } from '@cascade/model'
import { Info, LayoutGrid, Search } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { useStudioContext } from '~/composables/useStudio'
import { searchComponents } from '~/studio/componentSearch'
import { PALETTE_DRAG_TYPE, PALETTE_GROUPS } from '~/studio/nodeKinds'

/**
 * Component library. Each entry is a button: activating it (click, Enter or Space) adds the
 * component near the centre of the canvas, and dragging it drops the component where it is
 * released. Both paths run the same add command.
 *
 * As a drawer (narrow screens) it stays open for repeated adds: `done` shows a Done action, and
 * `added` names the last component added, since the drawer covers the canvas where it appears.
 */
const props = defineProps<{ closable?: boolean, done?: boolean, added?: string }>()
const emit = defineEmits<{
  add: [kind: NodeKind]
  close: []
  /** Mounted: the search field exists now, so the page can move focus to it. */
  ready: []
}>()
const studio = useStudioContext()
const search = ref('')
const searchInput = ref<{ $el?: HTMLInputElement }>()

const result = computed(() => searchComponents(search.value))
const sections = computed(() => PALETTE_GROUPS
  .map(group => ({ group, items: result.value.items.filter(item => item.group === group) }))
  .filter(section => section.items.length > 0))

// The page mounts the library on its first opening, before this component's code has loaded, so
// its focus call finds no field yet. The page decides on `ready` whether focus should still move.
onMounted(() => emit('ready'))

function clearSearch(): void {
  search.value = ''
  searchInput.value?.$el?.focus()
}

function onDragStart(event: DragEvent, kind: NodeKind): void {
  event.dataTransfer?.setData(PALETTE_DRAG_TYPE, kind)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
}
</script>

<template>
  <SidePanel
    title="Components"
    :icon="LayoutGrid"
    :closable="props.closable"
    @close="emit('close')"
  >
    <template #toolbar>
      <div class="relative">
        <Search
          class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted"
          aria-hidden="true"
        />
        <Input
          ref="searchInput"
          v-model="search"
          type="search"
          placeholder="Search components…"
          aria-label="Search components"
          aria-describedby="component-search-hint"
          class="h-9 pl-9 text-sm"
        />
      </div>
    </template>
    <p
      v-if="!studio.editable.value"
      class="mb-3 text-xs text-text-muted"
    >
      Components cannot be added while editing is unavailable.
    </p>
    <!-- Always present, so the search field's description is announced as it changes. -->
    <p
      id="component-search-hint"
      class="text-xs text-text-muted"
      :class="result.hint ? 'mb-3 flex gap-2 rounded-md border border-line bg-elevated p-2.5' : 'sr-only'"
      aria-live="polite"
      data-testid="component-search-hint"
    >
      <Info
        v-if="result.hint"
        class="mt-px size-3.5 shrink-0 text-text-muted"
        aria-hidden="true"
      />
      <span>{{ result.hint }}</span>
    </p>
    <CollapsibleSection
      v-for="section in sections"
      :key="section.group"
      :title="section.group"
      eyebrow
    >
      <ul class="grid grid-cols-[minmax(0,1fr)] gap-0.5">
        <li
          v-for="item in section.items"
          :key="item.kind"
        >
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="studio.editable.value ? undefined : 'Editing is unavailable here.'"
          >
            <button
              type="button"
              class="block w-full rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
              :draggable="studio.editable.value"
              :disabled="!studio.editable.value"
              :aria-describedby="describedBy"
              :data-kind="item.kind"
              @click="emit('add', item.kind)"
              @dragstart="onDragStart($event, item.kind)"
            >
              <span class="sr-only">Add </span>
              <ComponentTile
                variant="row"
                :title="item.label"
                :description="item.description"
                :icon="item.icon"
                :tone="item.tone"
              />
            </button>
          </DisabledReason>
        </li>
      </ul>
    </CollapsibleSection>
    <StateMessage
      v-if="sections.length === 0"
      kind="empty"
      title="No matching components"
      :description="`Nothing matches “${search.trim()}”. Search by kind, such as service, database or broker.`"
    >
      <template #actions>
        <Button
          variant="outline"
          size="sm"
          @click="clearSearch"
        >
          Clear search
        </Button>
      </template>
    </StateMessage>
    <template
      v-if="props.done"
      #footer
    >
      <div class="flex items-center gap-3">
        <p
          class="min-w-0 flex-1 truncate text-xs text-text-muted"
          data-testid="library-added"
        >
          {{ props.added ? `Added ${props.added}.` : 'Choose components to add.' }}
        </p>
        <Button
          size="sm"
          @click="emit('close')"
        >
          Done
        </Button>
      </div>
    </template>
  </SidePanel>
</template>
