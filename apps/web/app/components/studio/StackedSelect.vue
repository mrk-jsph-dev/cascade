<script setup lang="ts">
import { computed, useId } from 'vue'
import { Label } from '~/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import type { SelectOption } from './SelectField.vue'

/** A select with its label above it, for forms in dialogs and drill-in panels. */
const props = defineProps<{ label: string, options: readonly SelectOption[], disabled?: boolean, help?: string, placeholder?: string }>()
const model = defineModel<string>({ required: true })
const id = useId()
const helpId = useId()
// The select keeps an option's text from when it was mounted, so a label that changes later (the
// catalog arrives, something is renamed) has to be given to the trigger directly.
const shown = computed(() => props.options.find(o => o.value === model.value)?.label)
</script>

<template>
  <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
    <Label :for="id">{{ props.label }}</Label>
    <Select
      v-model="model"
      :disabled="props.disabled"
    >
      <SelectTrigger
        :id="id"
        class="w-full"
        :aria-describedby="props.help ? helpId : undefined"
      >
        <SelectValue :placeholder="props.placeholder">
          <template v-if="shown">
            {{ shown }}
          </template>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem
          v-for="option in props.options"
          :key="option.value"
          :value="option.value"
          :disabled="option.disabled"
        >
          {{ option.label }}
        </SelectItem>
      </SelectContent>
    </Select>
    <p
      v-if="props.help"
      :id="helpId"
      class="text-xs text-text-muted"
    >
      {{ props.help }}
    </p>
  </div>
</template>
