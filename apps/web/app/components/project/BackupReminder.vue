<script setup lang="ts">
import { DatabaseBackup, TriangleAlert } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import type { Reminder } from '~/persistence/backupReminder'

/**
 * Asks the user to back up projects whose changes exist only in this browser. Project names come
 * from documents and are rendered as text only.
 */
const props = defineProps<{
  reminder: Reminder
  busy: boolean
}>()

defineEmits<{ backup: [], later: [] }>()

/** Names listed before the rest are summarized as a count. */
const MAX_NAMED = 3

const subject = computed(() => {
  const names = props.reminder.projects
  if (names.length === 1) return `“${names[0]}” has changes`
  const listed = names.slice(0, MAX_NAMED).map(name => `“${name}”`).join(', ')
  const rest = names.length - MAX_NAMED
  return `${listed}${rest > 0 ? ` and ${rest} more` : ''} have changes`
})
</script>

<template>
  <section
    aria-labelledby="backup-reminder-title"
    class="grid gap-3 rounded-lg border border-messaging/50 bg-messaging/10 p-4 md:grid-cols-[1fr_auto] md:items-center"
  >
    <div class="flex items-start gap-3">
      <TriangleAlert
        class="mt-0.5 size-4 shrink-0 text-messaging"
        aria-hidden="true"
      />
      <div class="grid gap-1">
        <h2
          id="backup-reminder-title"
          class="text-sm font-semibold text-text"
        >
          Back up your projects
        </h2>
        <p class="text-xs text-text">
          {{ subject }} that exist only in this browser. Browsers can delete site data, for example
          Safari after seven days without a visit. A backup is one file you keep.
        </p>
      </div>
    </div>
    <div class="flex flex-wrap gap-2">
      <DisabledReason :reason="props.busy ? 'Another operation is in progress.' : undefined">
        <template #default="{ describedBy }">
          <Button
            size="sm"
            :disabled="props.busy"
            :aria-describedby="describedBy"
            @click="$emit('backup')"
          >
            <DatabaseBackup aria-hidden="true" />
            Back up all projects
          </Button>
        </template>
      </DisabledReason>
      <DisabledReason :reason="props.busy ? 'Another operation is in progress.' : undefined">
        <template #default="{ describedBy }">
          <Button
            size="sm"
            variant="outline"
            :disabled="props.busy"
            :aria-describedby="describedBy"
            @click="$emit('later')"
          >
            Remind me later
          </Button>
        </template>
      </DisabledReason>
    </div>
  </section>
</template>
