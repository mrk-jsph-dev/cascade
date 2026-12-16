<script setup lang="ts">
import { computed } from 'vue'
import { Switch } from '~/components/ui/switch'

/** Inspector row with an on/off switch; emits `commit` with the new state. */
const props = defineProps<{ isDefault?: boolean, label: string, value: boolean, help?: string, disabled?: boolean }>()
const emit = defineEmits<{ commit: [value: boolean] }>()

const model = computed({
  get: () => props.value,
  set: (value: boolean) => emit('commit', value),
})
</script>

<template>
  <FieldRow
    :label="props.label"
    :is-default="props.isDefault"
    :help="props.help"
  >
    <template #default="{ id, describedBy }">
      <div class="flex justify-end">
        <Switch
          :id="id"
          v-model="model"
          :disabled="props.disabled"
          :aria-describedby="describedBy"
        />
      </div>
    </template>
  </FieldRow>
</template>
