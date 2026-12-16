<script setup lang="ts">
import { computed } from 'vue'

/** A probability stored as a fraction (0–1), edited as a percentage with 0.1 % steps. */
const props = defineProps<{ isDefault?: boolean, label: string, value: number, help?: string, disabled?: boolean }>()
const emit = defineEmits<{ commit: [value: number] }>()

// Rounded so 0.005 shows as 0.5 rather than 0.49999999999999994.
const percent = computed({
  get: () => Math.round(props.value * 100_000) / 1000,
  set: (value: number) => emit('commit', Math.round(value * 1000) / 100_000),
})
</script>

<template>
  <FieldRow
    :label="props.label"
    :is-default="props.isDefault"
    unit="%"
    :help="props.help"
  >
    <template #default="{ id, describedBy }">
      <NumberStepper
        :id="id"
        v-model="percent"
        :min="0"
        :max="100"
        :step="0.1"
        :disabled="props.disabled"
        :aria-describedby="describedBy"
      />
    </template>
  </FieldRow>
</template>
