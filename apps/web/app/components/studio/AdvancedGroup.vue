<script setup lang="ts">
import { useStorage } from '@vueuse/core'

/**
 * Collapsible group for settings most designs can leave at their defaults. Collapsed by default;
 * whether it is open is remembered per group in localStorage (`cascade:advanced:<id>`), a display
 * preference of this device like the motion setting, not part of the project.
 */
const props = defineProps<{ id: string, title?: string }>()

const open = useStorage(`cascade:advanced:${props.id}`, false, undefined, { writeDefaults: false })
</script>

<template>
  <CollapsibleSection
    v-model:open="open"
    :title="props.title ?? 'Advanced'"
    :heading-level="4"
    :data-advanced="props.id"
  >
    <div class="grid gap-1">
      <slot />
    </div>
  </CollapsibleSection>
</template>
