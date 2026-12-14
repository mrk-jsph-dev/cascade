<script setup lang="ts">
import type { Component } from 'vue'
import { computed } from 'vue'
import { Select, SelectContent, SelectItem, SelectTrigger } from '~/components/ui/select'

/**
 * Selects the view within the current mode (for example Architecture Studio or Validation in
 * Design). Built on the listbox Select, so it supports type-ahead and arrow-key navigation.
 * Views that are not available yet stay listed but disabled, with the reason shown under the label.
 */
export interface ViewOption {
  value: string
  label: string
  icon: Component
  disabledReason?: string
}

const props = defineProps<{ views: ViewOption[] }>()
const model = defineModel<string>({ required: true })
const current = computed(() => props.views.find(view => view.value === model.value))
</script>

<template>
  <Select v-model="model">
    <SelectTrigger
      class="h-10 w-72 gap-3 text-sm"
      aria-label="View"
    >
      <span
        v-if="current"
        class="flex items-center gap-3"
      >
        <component
          :is="current.icon"
          class="size-4 text-text"
          aria-hidden="true"
        />
        {{ current.label }}
      </span>
    </SelectTrigger>
    <SelectContent class="border-line-strong">
      <SelectItem
        v-for="view in props.views"
        :key="view.value"
        :value="view.value"
        :disabled="!!view.disabledReason"
        class="py-2"
      >
        <component
          :is="view.icon"
          class="size-4"
          aria-hidden="true"
        />
        <span class="flex flex-col">
          <span>{{ view.label }}</span>
          <span
            v-if="view.disabledReason"
            class="text-2xs text-text-muted"
          >{{ view.disabledReason }}</span>
        </span>
      </SelectItem>
    </SelectContent>
  </Select>
</template>
