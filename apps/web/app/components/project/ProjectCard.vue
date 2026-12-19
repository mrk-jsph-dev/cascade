<script setup lang="ts">
import { Copy, Download, Trash2 } from '@lucide/vue'
import { useTimeAgo } from '@vueuse/core'
import { ARCHITECTURE_STYLES } from '@cascade/model'
import { computed } from 'vue'
import type { ProjectRecord } from '~/persistence/db'
import { formatBytes } from '~/persistence/quota'
import { Badge } from '~/components/ui/badge'

/**
 * One project in the workspace. The title is the link that opens the project; its pseudo-element
 * stretches over the card so the whole card is clickable while the action buttons stay separate
 * controls with their own names.
 */
const props = defineProps<{
  project: ProjectRecord
  busy?: boolean
}>()

defineEmits<{ export: [], duplicate: [], delete: [] }>()

const updated = useTimeAgo(() => new Date(props.project.updatedAt))
const styleLabel = computed(() => props.project.style === null
  ? 'Style not chosen'
  : ARCHITECTURE_STYLES.find(style => style.value === props.project.style)?.label ?? props.project.style)
</script>

<template>
  <article class="relative grid gap-3 rounded-xl border border-line bg-panel p-5 transition-colors focus-within:border-control-border hover:border-control-border">
    <div class="flex items-start gap-3">
      <h2 class="min-w-0 flex-1 text-base font-semibold text-text">
        <NuxtLink
          :to="`/app/p/${encodeURIComponent(props.project.id)}/design`"
          class="block truncate rounded-sm after:absolute after:inset-0 after:rounded-xl after:content-['']"
        >
          {{ props.project.name }}
        </NuxtLink>
      </h2>
      <Badge variant="outline">
        {{ styleLabel }}
      </Badge>
    </div>
    <p class="line-clamp-2 min-h-10 text-sm text-text-muted">
      {{ props.project.description || 'No description.' }}
    </p>
    <dl class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
      <div class="flex gap-1">
        <dt>Components</dt>
        <dd class="font-mono text-text">
          {{ props.project.nodeCount }}
        </dd>
      </div>
      <div class="flex gap-1">
        <dt>Connections</dt>
        <dd class="font-mono text-text">
          {{ props.project.edgeCount }}
        </dd>
      </div>
      <div class="flex gap-1">
        <dt>Size</dt>
        <dd class="font-mono text-text">
          {{ formatBytes(props.project.sizeBytes) }}
        </dd>
      </div>
    </dl>
    <div class="flex items-center gap-1 border-t border-line pt-3">
      <p class="mr-auto text-xs text-text-muted">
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
