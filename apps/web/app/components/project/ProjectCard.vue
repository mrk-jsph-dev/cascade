<script setup lang="ts">
import { Copy, Download, Trash2 } from '@lucide/vue'
import { useTimeAgo } from '@vueuse/core'
import { ARCHITECTURE_STYLES, type CascadeDocument } from '@cascade/model'
import { computed } from 'vue'
import type { ProjectRecord } from '~/persistence/db'
import { formatBytes } from '~/persistence/quota'
import { Badge } from '~/components/ui/badge'

/**
 * One project row in the workspace: a mini-diagram (its document is read only once the row scrolls
 * into view), the name, style, description, counts and size, when it was saved, and its actions.
 * The name is the link that opens the project; its pseudo-element stretches over the row so the
 * whole row is clickable while the action buttons stay separate controls with their own names.
 */
const props = defineProps<{
  project: ProjectRecord
  busy?: boolean
  /** Reads the project's document for the mini-diagram. */
  preview: () => Promise<CascadeDocument | null>
}>()

defineEmits<{ export: [], duplicate: [], delete: [] }>()

const updated = useTimeAgo(() => new Date(props.project.updatedAt))
const styleLabel = computed(() => props.project.style === null
  ? 'Style not chosen'
  : ARCHITECTURE_STYLES.find(style => style.value === props.project.style)?.label ?? props.project.style)
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
</script>

<template>
  <article class="group relative grid grid-cols-[minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6 lg:grid-cols-[18rem_minmax(0,1fr)_auto] lg:items-center">
    <div class="aspect-[2/1] rounded-md border border-line p-2 transition-colors group-focus-within:border-control-border group-hover:border-control-border">
      <ArchitecturePreview :document="props.preview" />
    </div>
    <div class="grid min-w-0 content-start gap-2">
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
          variant="secondary"
          class="text-mint"
        >
          {{ styleLabel }}
        </Badge>
      </div>
      <p class="line-clamp-2 text-sm text-text-muted">
        {{ props.project.description || 'No description.' }}
      </p>
      <dl class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-muted">
        <div>
          <dt class="sr-only">
            Components
          </dt>
          <dd>{{ plural(props.project.nodeCount, 'component') }}</dd>
        </div>
        <div>
          <dt class="sr-only">
            Connections
          </dt>
          <dd>{{ plural(props.project.edgeCount, 'connection') }}</dd>
        </div>
        <div v-if="props.project.serviceCount">
          <dt class="sr-only">
            Cloud services
          </dt>
          <dd>{{ plural(props.project.serviceCount, 'cloud service') }}</dd>
        </div>
        <div v-if="props.project.stageCount">
          <dt class="sr-only">
            Pipeline stages
          </dt>
          <dd>{{ plural(props.project.stageCount, 'pipeline stage') }}</dd>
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
          :label="`Export ${props.project.name}`"
          :icon="Download"
          size="icon-sm"
          :disabled-reason="props.busy ? 'Another operation is in progress.' : undefined"
          @click="$emit('export')"
        />
        <IconButton
          :label="`Duplicate ${props.project.name}`"
          :icon="Copy"
          size="icon-sm"
          :disabled-reason="props.busy ? 'Another operation is in progress.' : undefined"
          @click="$emit('duplicate')"
        />
        <IconButton
          :label="`Delete ${props.project.name}`"
          :icon="Trash2"
          size="icon-sm"
          :disabled-reason="props.busy ? 'Another operation is in progress.' : undefined"
          @click="$emit('delete')"
        />
      </div>
    </div>
  </article>
</template>
