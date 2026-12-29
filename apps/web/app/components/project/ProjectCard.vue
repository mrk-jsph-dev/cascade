<script setup lang="ts">
import { Copy, Download, Trash2 } from '@lucide/vue'
import { useTimeAgo } from '@vueuse/core'
import type { CascadeDocument } from '@cascade/model'
import type { ProjectRecord } from '~/persistence/db'

/**
 * One project in the workspace: its drawing (its document is read only once the card scrolls into
 * view), its name, when it was edited, and its actions. The name is the link that opens the
 * project; its pseudo-element stretches over the card, so the whole card is clickable while the
 * action buttons stay separate controls with their own names.
 */
const props = defineProps<{
  project: ProjectRecord
  busy?: boolean
  /** Reads the project's document for the drawing. */
  preview: () => Promise<CascadeDocument | null>
}>()

defineEmits<{ (event: 'export' | 'duplicate' | 'delete'): void }>()

const updated = useTimeAgo(() => new Date(props.project.updatedAt))
const ACTIONS = [['Export', Download, 'export'], ['Duplicate', Copy, 'duplicate'], ['Delete', Trash2, 'delete']] as const
</script>

<template>
  <article class="group relative grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-xl border border-line bg-panel transition-[border-color,box-shadow,translate] duration-(--cascade-duration-base) focus-within:border-control-border hover:-translate-y-0.5 hover:border-control-border hover:shadow-lg hover:shadow-text/5">
    <div class="aspect-[16/9] border-b border-line bg-canvas p-4">
      <ArchitecturePreview :document="props.preview" />
    </div>
    <div class="flex items-center gap-2 py-3 pr-2 pl-4">
      <div class="grid min-w-0 flex-1 gap-0.5">
        <h2 class="min-w-0 text-base font-semibold text-text">
          <NuxtLink
            :to="`/app/p/${encodeURIComponent(props.project.id)}/design`"
            class="block truncate rounded-sm underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline"
          >
            {{ props.project.name }}
          </NuxtLink>
        </h2>
        <p class="truncate text-xs text-text-muted">
          Edited <time :datetime="props.project.updatedAt">{{ updated }}</time>
        </p>
      </div>
      <!-- relative z-10 lifts the buttons above the stretched link. -->
      <div class="relative z-10 flex shrink-0">
        <IconButton
          v-for="[verb, icon, action] in ACTIONS"
          :key="action"
          :label="`${verb} ${props.project.name}`"
          :icon="icon"
          size="icon-sm"
          :disabled-reason="props.busy ? 'Another operation is in progress.' : undefined"
          @click="$emit(action)"
        />
      </div>
    </div>
  </article>
</template>
