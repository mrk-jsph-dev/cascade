<script setup lang="ts">
import type { NodeKind } from '@cascade/model'
import { Search } from '@lucide/vue'
import { computed, ref } from 'vue'
import { Input } from '~/components/ui/input'
import { useStudioContext } from '~/composables/useStudio'
import { NODE_KINDS, PALETTE_DRAG_TYPE, PALETTE_GROUPS } from '~/studio/nodeKinds'

/**
 * Component palette. Each entry is a button: activating it (click, Enter or Space) adds the
 * component near the centre of the canvas, and dragging it drops the component where it is
 * released. Both paths run the same add command.
 */
const props = defineProps<{ closable?: boolean }>()
const emit = defineEmits<{ add: [kind: NodeKind], close: [] }>()
const studio = useStudioContext()
const search = ref('')

const sections = computed(() => {
  const term = search.value.trim().toLowerCase()
  return PALETTE_GROUPS
    .map(group => ({ group, items: NODE_KINDS.filter(k => k.group === group && (!term || `${k.label} ${k.description}`.toLowerCase().includes(term))) }))
    .filter(section => section.items.length > 0)
})

function onDragStart(event: DragEvent, kind: NodeKind): void {
  event.dataTransfer?.setData(PALETTE_DRAG_TYPE, kind)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'
}
</script>

<template>
  <SidePanel
    title="Components"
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
          v-model="search"
          type="search"
          placeholder="Search components…"
          aria-label="Search components"
          class="h-10 pl-9 text-sm"
        />
      </div>
    </template>
    <p
      v-if="!studio.editable.value"
      class="mb-3 text-xs text-text-muted"
    >
      Components cannot be added while editing is unavailable.
    </p>
    <CollapsibleSection
      v-for="section in sections"
      :key="section.group"
      :title="section.group"
    >
      <ul class="grid grid-cols-[minmax(0,1fr)] gap-2">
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
              class="block w-full rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint disabled:cursor-not-allowed disabled:opacity-60"
              :draggable="studio.editable.value"
              :disabled="!studio.editable.value"
              :aria-describedby="describedBy"
              :data-kind="item.kind"
              @click="emit('add', item.kind)"
              @dragstart="onDragStart($event, item.kind)"
            >
              <span class="sr-only">Add </span>
              <ComponentTile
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
      :description="`Nothing matches “${search}”.`"
    />
  </SidePanel>
</template>
