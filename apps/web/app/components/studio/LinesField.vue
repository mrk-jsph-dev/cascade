<script setup lang="ts">
import { useId } from 'vue'
import { Label } from '~/components/ui/label'

/** A multi-line field holding a list, one item per line. */
const props = defineProps<{ label: string, help?: string, disabled?: boolean, error?: string | null }>()
const model = defineModel<string>({ required: true })
const id = useId()
const helpId = useId()
</script>

<template>
  <div class="grid gap-1.5">
    <Label :for="id">{{ props.label }}</Label>
    <textarea
      :id="id"
      v-model="model"
      rows="2"
      :disabled="props.disabled"
      :aria-describedby="props.help || props.error ? helpId : undefined"
      :aria-invalid="props.error ? true : undefined"
      class="min-h-16 w-full rounded-md border border-control-border bg-canvas px-3 py-2 text-sm text-text outline-none placeholder:text-text-muted focus-visible:border-mint disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-failure"
    />
    <p
      v-if="props.help || props.error"
      :id="helpId"
      class="text-xs"
      :class="props.error ? 'text-failure' : 'text-text-muted'"
    >
      {{ props.error ?? props.help }}
    </p>
  </div>
</template>
