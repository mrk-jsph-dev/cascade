<script setup lang="ts">
import { computed } from 'vue'

/**
 * Runtime or validation state. The state is always conveyed as text; the colored dot is a
 * redundant visual cue and is hidden from assistive technology.
 */
export type StatusKind = 'healthy' | 'degraded' | 'failed' | 'recovering' | 'info' | 'neutral'

const props = defineProps<{
  status: StatusKind
  /** Visible text; defaults to the capitalized status name. */
  label?: string
}>()

const DOT_CLASS: Record<StatusKind, string> = {
  healthy: 'bg-healthy',
  degraded: 'bg-messaging',
  failed: 'bg-failure',
  recovering: 'bg-recovery',
  info: 'bg-storage',
  neutral: 'bg-text-muted',
}

const TEXT_CLASS: Record<StatusKind, string> = {
  healthy: 'text-text',
  degraded: 'text-messaging',
  failed: 'text-failure',
  recovering: 'text-recovery',
  info: 'text-text',
  neutral: 'text-text-muted',
}

const text = computed(() => props.label ?? props.status.charAt(0).toUpperCase() + props.status.slice(1))
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 text-2xs font-medium"
    :class="TEXT_CLASS[status]"
    :data-status="status"
  >
    <span
      class="size-2 shrink-0 rounded-full"
      :class="DOT_CLASS[status]"
      aria-hidden="true"
    />
    {{ text }}
  </span>
</template>
