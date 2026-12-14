<script setup lang="ts">
import type { Component } from 'vue'
import { Check, CircleAlert, CircleDot, LoaderCircle } from '@lucide/vue'
import { useIntervalFn, useTimeAgo } from '@vueuse/core'
import { computed } from 'vue'

/**
 * Persistence state of the open project. Rendered as a polite live region so screen readers hear
 * "Saving…" / "Saved" transitions without stealing focus. useTimeAgo re-renders the relative
 * time every 30 s (an interval scheduler), so "Saved 2 min ago" stays accurate.
 */
export type SaveState = 'saved' | 'saving' | 'unsaved' | 'error'

const props = defineProps<{
  state: SaveState
  savedAt?: Date
}>()

const ago = useTimeAgo(() => props.savedAt ?? new Date(), { scheduler: refresh => useIntervalFn(refresh, 30_000) })

const view = computed<{ icon: Component, text: string, tone: string }>(() => {
  switch (props.state) {
    case 'saving': return { icon: LoaderCircle, text: 'Saving…', tone: 'text-text-muted' }
    case 'unsaved': return { icon: CircleDot, text: 'Unsaved changes', tone: 'text-messaging' }
    case 'error': return { icon: CircleAlert, text: 'Not saved: storage error', tone: 'text-failure' }
    default: return { icon: Check, text: props.savedAt ? `Saved ${ago.value}` : 'Saved', tone: 'text-text' }
  }
})
</script>

<template>
  <p
    class="inline-flex items-center gap-2 text-xs"
    :class="view.tone"
    role="status"
    aria-live="polite"
  >
    <component
      :is="view.icon"
      class="size-4"
      :class="{ 'animate-spin': props.state === 'saving', 'text-mint': props.state === 'saved' }"
      aria-hidden="true"
    />
    {{ view.text }}
  </p>
</template>
