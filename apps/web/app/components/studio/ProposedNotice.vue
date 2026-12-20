<script setup lang="ts">
import { Info } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'

/**
 * Shown while editing an item whose value was proposed but never confirmed. The editor opens it as
 * an open decision, so saving without confirming turns the proposal into the selected open state;
 * the notice says so and offers to confirm the proposal as is.
 */
const props = defineProps<{ decision: 'unresolved' | 'delegated' }>()
const emit = defineEmits<{ confirm: [] }>()

const consequence = computed(() => props.decision === 'delegated'
  ? 'Saving it as "Leave to the coding agent" hands the decision to the agent instead.'
  : 'Saving it as "Not decided yet" records it as an open decision.')
</script>

<template>
  <div
    role="note"
    class="flex gap-2 rounded-lg border border-messaging/50 bg-messaging/10 p-3 text-xs text-text"
    data-testid="proposed-notice"
  >
    <Info
      class="mt-0.5 size-4 shrink-0"
      aria-hidden="true"
    />
    <div class="grid gap-2">
      <p>
        This was proposed, not decided by you. {{ consequence }}
      </p>
      <Button
        variant="outline"
        size="sm"
        class="justify-self-start"
        @click="emit('confirm')"
      >
        Keep as decided by you
      </Button>
    </div>
  </div>
</template>
