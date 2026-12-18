<script setup lang="ts">
import { summarizeDocument } from '@cascade/model'
import { computed } from 'vue'
import type { ArchitectureTemplate } from '~/utils/templates'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'

/**
 * A curated template: thumbnail of its architecture, description, tags and the two ways to use
 * it. "Open as copy" stores an independent copy and opens it; "Customize" goes through the
 * new-project form with the template preselected.
 */
const props = defineProps<{
  template: ArchitectureTemplate
  busy?: boolean
}>()

defineEmits<{ open: [] }>()

const summary = computed(() => summarizeDocument(props.template.document))
const titleId = computed(() => `template-${props.template.id}-title`)
</script>

<template>
  <article
    class="grid grid-rows-[auto_1fr_auto] overflow-hidden rounded-xl border border-line bg-panel"
    :aria-labelledby="titleId"
  >
    <div class="aspect-[16/9] border-b border-line bg-dot-grid p-4">
      <ArchitecturePreview
        :document="props.template.document"
        :labels="false"
      />
    </div>
    <div class="grid content-start gap-3 p-5">
      <h2
        :id="titleId"
        class="text-base font-semibold text-text"
      >
        {{ props.template.document.name }}
      </h2>
      <p class="text-sm text-text-muted">
        {{ props.template.document.description }}
      </p>
      <NuxtLink
        :to="props.template.guidePath"
        class="w-fit text-sm text-mint underline underline-offset-2 hover:text-text"
      >
        Read the pattern guide
      </NuxtLink>
      <ul
        class="flex flex-wrap gap-1.5"
        aria-label="Tags"
      >
        <li
          v-for="tag in props.template.tags"
          :key="tag"
        >
          <Badge variant="secondary">
            {{ tag }}
          </Badge>
        </li>
      </ul>
      <p class="text-xs text-text-muted">
        <span class="font-mono text-text">{{ summary.nodes }}</span> components ·
        <span class="font-mono text-text">{{ summary.edges }}</span> connections ·
        <span class="font-mono text-text">{{ summary.scenarios }}</span> scenarios
      </p>
    </div>
    <div class="flex justify-end gap-2 border-t border-line p-4">
      <Button
        variant="outline"
        as-child
      >
        <NuxtLink :to="{ path: '/app/new', query: { template: props.template.id } }">
          Customize…
        </NuxtLink>
      </Button>
      <DisabledReason :reason="props.busy ? 'Creating a project…' : undefined">
        <template #default="{ describedBy }">
          <Button
            :disabled="props.busy"
            :aria-describedby="describedBy"
            @click="$emit('open')"
          >
            Open as copy
          </Button>
        </template>
      </DisabledReason>
    </div>
  </article>
</template>
