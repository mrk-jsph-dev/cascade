<script setup lang="ts">
import { computed } from 'vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { useSteadyOptions } from '~/composables/useSteadyOptions'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

/** Inspector row with a listbox select; emits `commit` with the chosen value. */
const props = defineProps<{
  isDefault?: boolean
  label: string
  value: string | undefined
  options: readonly SelectOption[]
  help?: string
  placeholder?: string
  disabled?: boolean
}>()
const emit = defineEmits<{ commit: [value: string] }>()

const model = computed({
  get: () => props.value,
  set: (value: string | undefined) => {
    if (value !== undefined && value !== props.value) emit('commit', value)
  },
})
// The select keeps an option's text from when it was mounted, so a label that changes later (the
// catalog arrives, something is renamed) has to be given to the trigger directly.
const shown = computed(() => props.options.find(o => o.value === props.value)?.label)
const { listed, onOpen } = useSteadyOptions(() => props.options)
</script>

<template>
  <FieldRow
    :label="props.label"
    :is-default="props.isDefault"
    :help="props.help"
  >
    <template #default="{ id, describedBy }">
      <Select
        v-model="model"
        :disabled="props.disabled"
        @update:open="onOpen"
      >
        <SelectTrigger
          :id="id"
          class="w-full"
          :aria-describedby="describedBy"
        >
          <SelectValue :placeholder="props.placeholder ?? 'Choose…'">
            <template v-if="shown">
              {{ shown }}
            </template>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="option in listed"
            :key="option.value"
            :value="option.value"
            :disabled="option.disabled"
          >
            {{ option.label }}
          </SelectItem>
        </SelectContent>
      </Select>
    </template>
  </FieldRow>
</template>
