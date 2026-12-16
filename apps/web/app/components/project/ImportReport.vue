<script setup lang="ts">
import { X } from '@lucide/vue'
import type { FileImportError, RestoreReport } from '~/composables/useWorkspace'

/**
 * Why an import failed: a file that could not be read at all (`error`), or the entries of a
 * restored backup that were skipped (`report`). Announced as an alert. Names and messages come
 * from the imported file and are rendered as text only.
 */
const props = defineProps<{
  error: FileImportError | null
  report: RestoreReport | null
}>()

defineEmits<{ dismiss: [] }>()

/** Entries listed before the rest are summarized as a count. */
const MAX_LISTED = 10
</script>

<template>
  <section
    v-if="props.error || props.report"
    role="alert"
    aria-labelledby="import-report-title"
    class="grid gap-2 rounded-lg border border-failure/60 bg-failure/10 p-4"
  >
    <div class="flex items-start gap-3">
      <h2
        id="import-report-title"
        class="mr-auto text-sm font-semibold text-text"
      >
        <template v-if="props.error">
          Could not import {{ props.error.fileName }}
        </template>
        <template v-else-if="props.report">
          {{ props.report.failed.length === 1 ? '1 project' : `${props.report.failed.length} projects` }}
          in {{ props.report.fileName }} could not be restored
        </template>
      </h2>
      <IconButton
        label="Dismiss import report"
        :icon="X"
        size="icon-sm"
        @click="$emit('dismiss')"
      />
    </div>
    <template v-if="props.error">
      <p class="text-sm text-text">
        {{ props.error.message }}
      </p>
      <ul
        v-if="props.error.issues.length > 1"
        class="grid list-disc gap-1 pl-5 text-xs text-text-muted"
      >
        <li
          v-for="issue in props.error.issues.slice(1, 6)"
          :key="`${issue.path}:${issue.message}`"
        >
          {{ issue.message }}
        </li>
      </ul>
    </template>
    <template v-else-if="props.report">
      <p class="text-sm text-text">
        {{ props.report.restored.length === 0
          ? 'No project was restored.'
          : `The other ${props.report.restored.length === 1 ? 'project was' : `${props.report.restored.length} projects were`} restored.` }}
      </p>
      <ul class="grid list-disc gap-1 pl-5 text-xs text-text-muted">
        <li
          v-for="failure in props.report.failed.slice(0, MAX_LISTED)"
          :key="failure.index"
        >
          <span class="text-text">{{ failure.name ?? `Entry ${failure.index + 1}` }}:</span>
          {{ failure.error.message }}
        </li>
        <li v-if="props.report.failed.length > MAX_LISTED">
          and {{ props.report.failed.length - MAX_LISTED }} more
        </li>
      </ul>
    </template>
  </section>
</template>
