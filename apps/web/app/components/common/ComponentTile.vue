<script setup lang="ts">
import type { Component } from 'vue'

/**
 * Card for an architecture component type: a colored icon tile, a title and a short
 * description, which wraps rather than being cut off. The tone encodes the component family
 * (compute, messaging, storage, neutral); the title always names it, so color is never the only
 * cue.
 */
export type ComponentTone = 'compute' | 'messaging' | 'storage' | 'neutral'

const props = defineProps<{
  title: string
  description: string
  icon: Component
  tone: ComponentTone
  /** `row`: a borderless list row, as in the editor's component library. */
  variant?: 'card' | 'row'
}>()

const TONE_CLASS: Record<ComponentTone, string> = {
  compute: 'text-mint',
  messaging: 'text-messaging',
  storage: 'text-storage',
  neutral: 'text-text-muted',
}
</script>

<template>
  <div
    class="flex items-center gap-3 transition-colors hover:bg-elevated"
    :class="props.variant === 'row' ? 'rounded-md px-2 py-2' : 'rounded-lg border border-line bg-panel px-3 py-2.5 hover:border-line-strong'"
  >
    <span
      v-if="props.variant === 'row'"
      class="grid size-8 shrink-0 place-items-center rounded-md bg-elevated"
      aria-hidden="true"
    >
      <component
        :is="props.icon"
        class="size-4"
        :class="TONE_CLASS[props.tone]"
      />
    </span>
    <component
      :is="props.icon"
      v-else
      class="size-7 shrink-0"
      :class="TONE_CLASS[props.tone]"
      aria-hidden="true"
    />
    <div class="min-w-0">
      <p class="truncate text-sm font-semibold text-text">
        {{ props.title }}
      </p>
      <p class="text-2xs text-text-muted">
        {{ props.description }}
      </p>
    </div>
  </div>
</template>
