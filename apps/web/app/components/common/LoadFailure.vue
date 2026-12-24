<script setup lang="ts">
import { RotateCcw } from '@lucide/vue'
import { ref } from 'vue'
import { Button } from '~/components/ui/button'
import { flushAllSessions } from '~/studio/sessions'

/**
 * Shown where part of the app should be when its code could not be downloaded, with a retry.
 * A browser may answer a repeated import of a failed file from memory, and a new deployment removes
 * old files; neither recovers without a page load, so after a failed retry Reload is offered too.
 */
const props = defineProps<{ busy: boolean, retried: boolean }>()
const emit = defineEmits<{ retry: [] }>()

const unsaved = ref(false)

async function reload(): Promise<void> {
  unsaved.value = !await flushAllSessions()
  if (!unsaved.value) window.location.reload()
}
</script>

<template>
  <div class="grid gap-4">
    <p
      role="alert"
      class="text-sm text-text-muted"
    >
      <template v-if="unsaved">
        Your latest changes could not be saved, so the page was not reloaded. Free up storage or export the project first.
      </template>
      <template v-else-if="props.retried">
        It still did not load. Check your connection and try again, or reload the page. Your work is saved before the page reloads.
      </template>
      <template v-else>
        Its files could not be downloaded. Check your connection, then try again. Your project is not affected.
      </template>
    </p>
    <div class="flex flex-wrap justify-end gap-2">
      <slot />
      <Button
        v-if="props.retried"
        variant="outline"
        @click="reload"
      >
        Reload page
      </Button>
      <!-- Not disabled while it loads: a disabled button drops keyboard focus. -->
      <Button
        :aria-busy="props.busy || undefined"
        @click="props.busy || emit('retry')"
      >
        <RotateCcw
          :class="{ 'animate-spin': props.busy }"
          aria-hidden="true"
        />
        Try again
      </Button>
    </div>
  </div>
</template>
