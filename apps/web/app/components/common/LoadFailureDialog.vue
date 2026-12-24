<script setup lang="ts">
import LoadFailure from './LoadFailure.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '~/components/ui/dialog'

/** Takes the place of a dialog or popover whose code could not be downloaded (see lazyDialog). */
const props = defineProps<{ label: string, busy: boolean, retried: boolean }>()
const emit = defineEmits<{ retry: [], close: [], closeAutoFocus: [event: Event] }>()
</script>

<template>
  <Dialog
    :open="true"
    @update:open="open => open || emit('close')"
  >
    <DialogContent
      class="border-line-strong bg-panel"
      :aria-describedby="undefined"
      @close-auto-focus="event => emit('closeAutoFocus', event)"
    >
      <DialogHeader>
        <DialogTitle>{{ props.label }} did not load</DialogTitle>
      </DialogHeader>
      <LoadFailure
        :busy="props.busy"
        :retried="props.retried"
        @retry="emit('retry')"
      >
        <Button
          variant="ghost"
          @click="emit('close')"
        >
          Close
        </Button>
      </LoadFailure>
    </DialogContent>
  </Dialog>
</template>
