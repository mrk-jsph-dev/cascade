<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import DisabledReason from '~/components/common/DisabledReason.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'

/** Renames a page on narrow screens, where there is no tab to edit in place. */
const props = defineProps<{ name: string }>()
const emit = defineEmits<{ rename: [name: string], restoreFocus: [] }>()
const open = defineModel<boolean>('open', { required: true })
const draft = ref(props.name)
const renameReason = computed(() => draft.value.trim() ? undefined : 'Enter a page name.')

watch(open, (isOpen) => {
  if (isOpen) draft.value = props.name
})

function save(): void {
  if (renameReason.value) return
  open.value = false
  emit('rename', draft.value.trim().slice(0, 80))
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="bg-panel sm:max-w-sm"
      @close-auto-focus.prevent="emit('restoreFocus')"
    >
      <DialogHeader>
        <DialogTitle>Rename page</DialogTitle>
        <DialogDescription class="text-text-muted">
          The name shows on the page's tab. An architecture page's name also titles its diagram in the plan.
        </DialogDescription>
      </DialogHeader>
      <form
        class="grid gap-4"
        @submit.prevent="save"
      >
        <label class="grid gap-1.5 text-xs text-text">
          Page name
          <Input
            v-model="draft"
            maxlength="80"
            autocomplete="off"
          />
        </label>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="open = false"
          >
            Cancel
          </Button>
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="renameReason"
          >
            <Button
              type="submit"
              :disabled="!!renameReason"
              :aria-describedby="describedBy"
            >
              Rename
            </Button>
          </DisabledReason>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
