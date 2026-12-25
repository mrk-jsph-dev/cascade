<script setup lang="ts">
import { ArrowRight } from '@lucide/vue'
import { summarizeDocument } from '@cascade/model'
import { computed, onMounted, ref } from 'vue'
import type { ArchitectureTemplate } from '~/utils/templates'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'

/**
 * One gallery row: a mini-diagram of the template, its description, tags and counts. The whole
 * row opens it: "Open as copy" stretches its hit area over the row (the link itself stays the
 * one control in the tab order), and stores an independent copy before opening it. The pattern
 * guide link sits above that area. Below the md breakpoint the row stacks.
 */
const props = defineProps<{
  template: ArchitectureTemplate
  busy?: boolean
}>()

defineEmits<{ open: [] }>()

// The gallery is prerendered, so its buttons show before the page's code runs. A click made then
// would be lost; until the card is mounted its button is disabled, without looking different.
const mounted = ref(false)
onMounted(() => {
  mounted.value = true
})

const summary = computed(() => summarizeDocument(props.template.document))
const titleId = computed(() => `template-${props.template.id}-title`)
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
</script>

<template>
  <article
    class="relative grid grid-cols-[minmax(0,1fr)] gap-5 rounded-lg py-7 hover:bg-elevated/50 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)_auto] md:items-center md:gap-9"
    :aria-labelledby="titleId"
  >
    <div class="aspect-[2/1] rounded-md border border-line p-2">
      <ArchitecturePreview :document="props.template.document" />
    </div>
    <div class="grid content-start gap-3">
      <h2
        :id="titleId"
        class="text-2xl font-semibold tracking-tight text-text"
      >
        {{ props.template.document.name }}
      </h2>
      <p class="max-w-prose text-sm text-text-muted">
        {{ props.template.document.description }}
      </p>
      <ul
        class="flex flex-wrap gap-1.5"
        aria-label="Tags"
      >
        <li
          v-for="tag in props.template.tags"
          :key="tag"
        >
          <Badge
            variant="secondary"
            class="text-mint"
          >
            {{ tag }}
          </Badge>
        </li>
      </ul>
      <p class="text-sm text-text-muted">
        {{ plural(summary.nodes, 'component') }} · {{ plural(summary.edges, 'connection') }} · {{ plural(summary.scenarios, 'scenario') }}
      </p>
    </div>
    <div class="flex flex-wrap items-center gap-2 md:grid md:min-w-40 md:justify-items-stretch">
      <NuxtLink
        v-if="props.template.guidePath"
        :to="props.template.guidePath"
        class="relative z-1 inline-flex min-h-6 items-center gap-1.5 text-sm font-medium text-mint underline-offset-2 hover:underline md:mb-1"
      >
        Pattern guide<span class="sr-only"> for {{ props.template.document.name }}</span>
        <ArrowRight
          class="size-4"
          aria-hidden="true"
        />
      </NuxtLink>
      <DisabledReason :reason="props.busy ? 'Creating a project…' : undefined">
        <template #default="{ describedBy }">
          <Button
            class="w-full after:absolute after:inset-0 after:content-['']"
            :class="{ 'disabled:opacity-100': !mounted }"
            :disabled="props.busy || !mounted"
            :aria-describedby="describedBy"
            @click="$emit('open')"
          >
            <ArrowRight aria-hidden="true" />
            Open as copy<span class="sr-only">: {{ props.template.document.name }}</span>
          </Button>
        </template>
      </DisabledReason>
    </div>
  </article>
</template>
