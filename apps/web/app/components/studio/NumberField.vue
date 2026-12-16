<script setup lang="ts">
import { computed } from 'vue'

/** Inspector row with a numeric spin button; emits `commit` with each committed value. */
const props = withDefaults(defineProps<{
  isDefault?: boolean
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  unit?: string
  help?: string
  disabled?: boolean
}>(), { min: 0, max: Number.POSITIVE_INFINITY, step: 1, unit: undefined, help: undefined })
const emit = defineEmits<{ commit: [value: number] }>()

const model = computed({
  get: () => props.value,
  set: (value: number) => {
    if (value !== props.value) emit('commit', value)
  },
})
</script>

<template>
  <FieldRow
    :label="props.label"
    :is-default="props.isDefault"
    :unit="props.unit"
    :help="props.help"
  >
    <template #default="{ id, describedBy }">
      <NumberStepper
        :id="id"
        v-model="model"
        :min="props.min"
        :max="props.max"
        :step="props.step"
        :disabled="props.disabled"
        :aria-describedby="describedBy"
      />
    </template>
  </FieldRow>
</template>
