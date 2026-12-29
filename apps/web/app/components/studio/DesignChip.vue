<script setup lang="ts">
import type { ChipTone } from '~/studio/projection'

/**
 * A short quality or decision annotation. The tone is carried by the text ("undecided",
 * "delegated") and the outline pattern (dashed when open) as well as by color.
 */
const props = defineProps<{ label: string, tone: ChipTone }>()
</script>

<template>
  <span
    class="inline-flex max-w-full items-center rounded-md border text-center text-balance break-words px-2 py-0.5 text-xs font-semibold"
    :class="{
      'border-mint/40 bg-mint-soft text-mint': props.tone === 'set',
      'border-dashed border-decision-line bg-decision-soft text-decision': props.tone === 'open',
      'border-control-border bg-panel text-text-muted': props.tone === 'delegated',
    }"
    :data-tone="props.tone"
  >{{ props.label }}</span>
</template>
