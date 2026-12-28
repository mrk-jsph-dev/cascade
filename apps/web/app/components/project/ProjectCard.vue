<script setup lang="ts">
import { Copy, Download, Trash2 } from '@lucide/vue'
import { useTimeAgo } from '@vueuse/core'
import { ARCHITECTURE_STYLES, type CascadeDocument } from '@cascade/model'
import { computed, shallowRef } from 'vue'
import type { ProjectRecord } from '~/persistence/db'
import { formatBytes } from '~/persistence/quota'
import { AREA_LABEL, designAreas, recordedDesigns, type DesignArea } from '~/studio/designArea'
import { Badge } from '~/components/ui/badge'
import { plural } from '~/utils/designCounts'

/**
 * One project row in the workspace: a mini-diagram (its document is read only once the row scrolls
 * into view), the name, its designs, description, counts and size, when it was saved, and its actions.
 * The name is the link that opens the project; its pseudo-element stretches over the row so the
 * whole row is clickable while the action buttons stay separate controls with their own names.
 */
const props = defineProps<{
  project: ProjectRecord
  busy?: boolean
  /** Reads the project's document for the mini-diagram. */
  preview: () => Promise<CascadeDocument | null>
}>()

defineEmits<{ (event: 'export' | 'duplicate' | 'delete'): void }>()

const updated = useTimeAgo(() => new Date(props.project.updatedAt))
const styleLabel = computed(() => props.project.style === null
  ? 'Style not chosen'
  : ARCHITECTURE_STYLES.find(style => style.value === props.project.style)?.label ?? props.project.style)
// A project last saved before its designs were recorded says what it holds once its document is read.
const opened = shallowRef<CascadeDocument | null>(null)
async function readPreview(): Promise<CascadeDocument | null> {
  return opened.value = await props.preview()
}
const designs = computed(() => (props.project.designs || !opened.value ? recordedDesigns(props.project) : designAreas(opened.value)))
/** What the project holds: its design, the name read out before the count, the count and its word. */
const counts = computed(() => {
  const { nodeCount, edgeCount } = props.project
  const delivery = opened.value?.design.delivery
  const serviceCount = props.project.serviceCount ?? delivery?.services.length ?? 0
  const stageCount = props.project.stageCount ?? delivery?.pipeline.stages.length ?? 0
  const all: Array<[area: DesignArea, name: string, count: number, word: string]> = [
    ['architecture', 'Components', nodeCount, 'component'],
    ['architecture', 'Connections', edgeCount, 'connection'],
    ['cloud', 'Cloud services', serviceCount, 'cloud service'],
    ['pipeline', 'Pipeline stages', stageCount, 'pipeline stage'],
  ]
  return all.filter(([area]) => designs.value.includes(area))
})
const ACTIONS = [['Export', Download, 'export'], ['Duplicate', Copy, 'duplicate'], ['Delete', Trash2, 'delete']] as const
</script>

<template>
  <article class="group relative grid grid-cols-[minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6 lg:grid-cols-[18rem_minmax(0,1fr)_auto] lg:items-center">
    <div class="aspect-[2/1] rounded-md border border-line p-2 transition-colors group-focus-within:border-control-border group-hover:border-control-border">
      <ArchitecturePreview :document="readPreview" />
    </div>
    <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 class="min-w-0 text-2xl font-semibold tracking-tight text-mint">
          <NuxtLink
            :to="`/app/p/${encodeURIComponent(props.project.id)}/design`"
            class="block truncate rounded-sm underline-offset-4 after:absolute after:inset-0 after:content-[''] hover:underline"
          >
            {{ props.project.name }}
          </NuxtLink>
        </h2>
        <Badge
          v-for="area in designs"
          :key="area"
          variant="secondary"
          class="text-mint"
        >
          {{ AREA_LABEL[area] }}
        </Badge>
        <Badge
          v-if="designs.includes('architecture')"
          variant="outline"
          class="text-text-muted"
        >
          {{ styleLabel }}
        </Badge>
      </div>
      <p class="line-clamp-2 text-sm text-text-muted">
        {{ props.project.description || 'No description.' }}
      </p>
      <dl class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-muted">
        <div
          v-for="[, name, count, word] in counts"
          :key="name"
        >
          <dt class="sr-only">
            {{ name }}
          </dt>
          <dd>{{ plural(count, word) }}</dd>
        </div>
        <div>
          <dt class="sr-only">
            Size
          </dt>
          <dd class="font-mono">
            {{ formatBytes(props.project.sizeBytes) }}
          </dd>
        </div>
      </dl>
    </div>
    <div class="flex items-center gap-3 sm:col-start-2 lg:col-start-3 lg:grid lg:justify-items-end">
      <p class="mr-auto flex items-center gap-2 text-xs text-text-muted lg:mr-0">
        <span
          class="size-2 rounded-full bg-mint"
          aria-hidden="true"
        />
        Saved <time :datetime="props.project.updatedAt">{{ updated }}</time>
      </p>
      <!-- relative z-10 lifts the buttons above the stretched link. -->
      <div class="relative z-10 flex gap-1">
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
