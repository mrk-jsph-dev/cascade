<script setup lang="ts">
import { ref } from 'vue'
import { FAILURE_REASONS } from '~/simulation/eventCatalog'

/**
 * What each failure reason in the event log and the run summary means, from the same table the
 * event lines use. Collapsed by default so the log keeps its height.
 */
const open = ref(false)
const REASONS = Object.values(FAILURE_REASONS)
</script>

<template>
  <CollapsibleSection
    v-model:open="open"
    class="shrink-0"
    title="What the failure reasons mean"
    :heading-level="4"
  >
    <!-- The events panel has a fixed height, so the list scrolls within its own box; it is
         focusable so keyboard users can scroll it. -->
    <div
      class="max-h-40 overflow-y-auto pr-1"
      tabindex="0"
      role="region"
      aria-label="Failure reasons"
    >
      <dl class="grid gap-1 text-xs">
        <div
          v-for="reason in REASONS"
          :key="reason.label"
          class="grid grid-cols-[9rem_1fr] gap-2"
        >
          <dt class="font-medium text-text">
            {{ reason.label }}
          </dt>
          <dd class="text-text-muted">
            {{ reason.description }}
          </dd>
        </div>
      </dl>
    </div>
  </CollapsibleSection>
</template>
