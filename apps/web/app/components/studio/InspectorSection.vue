<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'

/**
 * A titled group of inspector rows, separated from the previous group by a divider. With a
 * `summary` it can be folded, and the summary says what is inside.
 */
const props = defineProps<{
  title: string
  summary?: string
  /** Whether a section with a summary starts open. */
  open?: boolean
}>()
/** Read once: what is inside can change what a section starts as, and must not fold it under the user. */
const startsOpen = props.open
</script>

<template>
  <details
    v-if="props.summary !== undefined"
    :open="startsOpen"
    class="group border-t border-line pt-4 first:border-t-0 first:pt-0"
  >
    <summary class="flex cursor-pointer list-none items-start gap-2 rounded-sm [&::-webkit-details-marker]:hidden">
      <span class="min-w-0 flex-1">
        <h3 class="text-base font-semibold text-text">{{ props.title }}</h3>
        <span class="block text-xs [overflow-wrap:anywhere] text-text-muted">{{ props.summary }}</span>
      </span>
      <ChevronRight
        class="mt-1 size-4 shrink-0 text-text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none"
        aria-hidden="true"
      />
    </summary>
    <div class="mt-2 grid gap-1">
      <slot />
    </div>
  </details>
  <section
    v-else
    class="grid gap-1 border-t border-line pt-4 first:border-t-0 first:pt-0"
  >
    <h3 class="mb-1 text-base font-semibold text-text">
      {{ props.title }}
    </h3>
    <slot />
  </section>
</template>
