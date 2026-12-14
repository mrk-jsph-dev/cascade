<script setup lang="ts">
import { computed } from 'vue'
import { formatBytes, type StorageEstimateSummary } from '~/persistence/quota'

/**
 * Browser storage used by this site against the quota the browser grants it. The level is stated
 * in text (and as the meter's value), so the bar's color is never the only signal.
 */
const props = defineProps<{
  estimate: StorageEstimateSummary | null
}>()

const percent = computed(() => (props.estimate ? Math.min(100, props.estimate.ratio * 100) : 0))
const levelText = computed(() => {
  switch (props.estimate?.level) {
    case 'critical': return 'Almost full: export projects and delete ones you no longer need.'
    case 'warning': return 'Filling up: consider exporting and deleting old projects.'
    default: return null
  }
})
const BAR_CLASS = { ok: 'bg-mint', warning: 'bg-messaging', critical: 'bg-failure' } as const
</script>

<template>
  <div class="grid gap-2">
    <template v-if="props.estimate">
      <div class="flex items-baseline justify-between gap-4 text-xs">
        <span
          id="storage-meter-label"
          class="text-text"
        >Browser storage</span>
        <span class="font-mono text-text-muted">{{ formatBytes(props.estimate.usageBytes) }} of {{ formatBytes(props.estimate.quotaBytes) }}</span>
      </div>
      <div
        role="meter"
        aria-labelledby="storage-meter-label"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(percent)"
        :aria-valuetext="`${percent.toFixed(1)}% used`"
        class="h-2 overflow-hidden rounded-full bg-elevated"
      >
        <div
          class="h-full rounded-full"
          :class="BAR_CLASS[props.estimate.level]"
          :style="{ width: `${Math.max(percent, 1)}%` }"
        />
      </div>
      <p
        v-if="levelText"
        class="text-xs"
        :class="props.estimate.level === 'critical' ? 'text-failure' : 'text-messaging'"
      >
        {{ levelText }}
      </p>
      <p class="text-2xs text-text-muted">
        {{ props.estimate.persisted
          ? 'Persistent storage is granted: the browser will not clear this data on its own.'
          : 'The browser may clear this data under storage pressure. Export projects you want to keep.' }}
      </p>
    </template>
    <p
      v-else
      class="text-xs text-text-muted"
    >
      This browser does not report storage usage.
    </p>
  </div>
</template>
