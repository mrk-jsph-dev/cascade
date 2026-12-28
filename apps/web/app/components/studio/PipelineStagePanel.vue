<script setup lang="ts">
import type { PipelineStage } from '@cascade/model'
import { Cable, ChevronRight, Copy, Group, Pencil, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioDocument } from '~/composables/useStudio'
import type { SelectionAction } from '~/studio/actionBar'
import { STAGE_ICON, stageSubtitle } from '~/studio/pipelineStages'

/** The selected stage's essentials beside the canvas, like the component's selection panel. */
const props = defineProps<{ card: PipelineStage }>()
const emit = defineEmits<{ action: [action: SelectionAction, event: MouseEvent], details: [event: MouseEvent] }>()
const doc = useStudioDocument()

const nameOf = (id: string) => doc.value.design.delivery.pipeline.stages.find(s => s.id === id)?.name ?? id
const waitsFor = computed(() => props.card.dependsOn.map(nameOf).join(', ') || 'Nothing')
const next = computed(() => doc.value.design.delivery.pipeline.stages.filter(s => s.dependsOn.includes(props.card.id)).map(s => s.name).join(', ') || 'Nothing')
</script>

<template>
  <section
    :aria-label="`Selected: ${props.card.name}`"
    class="nodrag nopan grid w-64 gap-2.5 rounded-xl float-surface p-3"
    data-testid="pipeline-stage-panel"
  >
    <header class="flex min-w-0 items-center gap-2.5">
      <span
        class="grid size-8 shrink-0 place-items-center rounded-md bg-elevated text-text-muted"
        aria-hidden="true"
      >
        <component
          :is="STAGE_ICON[props.card.kind]"
          class="size-4"
        />
      </span>
      <div class="min-w-0 flex-1">
        <p
          class="truncate text-sm leading-5 font-semibold text-text"
          :title="props.card.name"
        >
          {{ props.card.name }}
        </p>
        <p
          class="truncate text-xs leading-4 text-text-muted"
          :title="stageSubtitle(doc, props.card)"
        >
          {{ stageSubtitle(doc, props.card) }}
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
      <div
        v-for="[term, value] in [['Waits for', waitsFor], ['Then', next]]"
        :key="term"
        class="min-w-0"
      >
        <dt class="text-text-muted">
          {{ term }}
        </dt>
        <dd
          class="truncate font-medium text-text"
          :title="value"
        >
          {{ value }}
        </dd>
      </div>
    </dl>
    <div
      role="group"
      :aria-label="`Actions for ${props.card.name}`"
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
