<script setup lang="ts">
import type { CloudService } from '@cascade/model'
import { Cable, Check, ChevronRight, Copy, Group, Pencil, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import type { SelectionAction } from '~/studio/actionBar'
import { serviceGlyph } from '~/studio/cloudAdapter'
import { confirmServices } from '~/studio/cloudCommands'
import { serviceEntry, serviceName, serviceSubtitle } from '~/studio/cloudServices'

/** The selected cloud service's essentials beside the canvas, like the component's selection panel. */
const props = defineProps<{ service: CloudService }>()
const emit = defineEmits<{ action: [action: SelectionAction, event: MouseEvent], details: [event: MouseEvent] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()

const name = computed(() => serviceName(doc.value, props.service, catalog.value))
const glyph = computed(() => serviceGlyph(serviceEntry(catalog.value, props.service.mappingId)?.icon))
const connections = computed(() => {
  const all = doc.value.design.delivery.connections
  const outgoing = all.filter(c => c.from === props.service.id).length
  const incoming = all.filter(c => c.to === props.service.id).length
  return [outgoing ? `${outgoing} out` : '', incoming ? `${incoming} in` : ''].filter(Boolean).join(' · ') || 'None yet'
})
</script>

<template>
  <section
    :aria-label="`Selected: ${name}`"
    class="nodrag nopan grid w-64 gap-2.5 rounded-xl float-surface p-3"
    data-testid="cloud-service-panel"
  >
    <header class="flex min-w-0 items-center gap-2.5">
      <span
        class="grid size-8 shrink-0 place-items-center rounded-md bg-elevated text-text-muted"
        aria-hidden="true"
      >
        <component
          :is="glyph"
          class="size-4"
        />
      </span>
      <div class="min-w-0 flex-1">
        <p
          class="truncate text-sm leading-5 font-semibold text-text"
          :title="name"
        >
          {{ name }}
        </p>
        <p
          class="truncate text-xs leading-4 text-text-muted"
          :title="serviceSubtitle(doc, props.service, catalog)"
        >
          {{ serviceSubtitle(doc, props.service, catalog) }}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        class="h-7 shrink-0 gap-1 px-2 text-xs text-text-muted hover:text-text"
        aria-label="All details"
        aria-controls="design-details"
        @click="emit('details', $event)"
      >
        Details <ChevronRight
          class="size-3.5"
          aria-hidden="true"
        />
      </Button>
    </header>
    <dl class="grid grid-cols-2 gap-x-3 rounded-lg bg-elevated/60 px-2.5 py-1.5 text-xs canvas-phone:hidden">
      <div class="min-w-0">
        <dt class="text-text-muted">
          Runs
        </dt>
        <dd class="truncate font-medium text-text">
          {{ props.service.nodeIds.length === 0 ? 'No component' : props.service.nodeIds.length === 1 ? '1 component' : `${props.service.nodeIds.length} components` }}
        </dd>
      </div>
      <div class="min-w-0">
        <dt class="text-text-muted">
          Connections
        </dt>
        <dd class="truncate font-medium text-text">
          {{ connections }}
        </dd>
      </div>
    </dl>
    <Button
      v-if="props.service.decision.status === 'proposed'"
      variant="outline"
      size="sm"
      data-testid="confirm-service"
      @click="studio.execute(confirmServices([props.service.id]))"
    >
      <Check aria-hidden="true" /> Confirm this suggestion
    </Button>
    <div
      role="group"
      :aria-label="`Actions for ${name}`"
      class="flex min-w-0 flex-wrap items-center gap-0.5"
    >
      <IconButton
        label="Rename"
        :icon="Pencil"
        size="icon-sm"
        @click="emit('action', 'rename', $event)"
      />
      <IconButton
        label="Connect"
        :icon="Cable"
        size="icon-sm"
        shortcut="c"
        @click="emit('action', 'connect', $event)"
      />
      <span
        class="mx-1 h-5 w-px bg-line canvas-phone:hidden"
        aria-hidden="true"
      />
      <IconButton
        label="Duplicate"
        :icon="Copy"
        size="icon-sm"
        shortcut="mod+d"
        @click="emit('action', 'duplicate', $event)"
      />
      <IconButton
        label="Group"
        :icon="Group"
        size="icon-sm"
        shortcut="mod+g"
        @click="emit('action', 'group', $event)"
      />
      <span class="ml-auto">
        <IconButton
          label="Delete"
          :icon="Trash2"
          size="icon-sm"
          shortcut="delete"
          @click="emit('action', 'delete', $event)"
        />
      </span>
    </div>
  </section>
</template>
