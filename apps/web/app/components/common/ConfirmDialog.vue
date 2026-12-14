<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '~/components/ui/alert-dialog'
import { buttonVariants } from '~/components/ui/button'
import { Input } from '~/components/ui/input'

/**
 * Confirmation for consequential actions, built on the alertdialog role: focus is trapped
 * inside and Escape cancels, while clicking outside does not dismiss it, so the decision is explicit.
 *
 * `confirmText` adds a typed confirmation (for example the project name before deleting it):
 * the confirm button stays disabled until the input matches exactly.
 */
const props = withDefaults(defineProps<{
  title: string
  description: string
  confirmLabel?: string
  destructive?: boolean
  confirmText?: string
}>(), { confirmLabel: 'Confirm', destructive: false, confirmText: undefined })

const emit = defineEmits<{ confirm: [] }>()
const open = defineModel<boolean>('open', { required: true })
const typed = ref('')

watch(open, (isOpen) => {
  if (isOpen) typed.value = ''
})

const canConfirm = computed(() => !props.confirmText || typed.value === props.confirmText)
</script>

<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent class="border-line-strong bg-panel">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ props.title }}</AlertDialogTitle>
        <AlertDialogDescription class="text-text-muted">
          {{ props.description }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <label
        v-if="props.confirmText"
        class="grid gap-1.5 text-xs text-text"
      >
        Type <strong class="font-mono">{{ props.confirmText }}</strong> to confirm
        <Input
          v-model="typed"
          autocomplete="off"
          spellcheck="false"
        />
      </label>
      <AlertDialogFooter>
        <AlertDialogCancel :class="buttonVariants({ variant: 'outline' })">
          Cancel
        </AlertDialogCancel>
        <AlertDialogAction
          :class="buttonVariants({ variant: props.destructive ? 'destructive' : 'default' })"
          :disabled="!canConfirm"
          @click="emit('confirm')"
        >
          {{ props.confirmLabel }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
