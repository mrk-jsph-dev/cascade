<script setup lang="ts">
import type { PipelineStage } from '@cascade/model'
import { computed, ref } from 'vue'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { ownStep, stepSections, type CardChoice } from '~/studio/addList'
import CardChoiceList from './CardChoiceList.vue'

/** The steps a stage can take, by group. Text that is typed can always be used as it is. */
const props = defineProps<{ stage: PipelineStage }>()
const emit = defineEmits<{ choose: [value: string], close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog, failed, catalogReason } = useCatalog()
const query = ref('')

const options = computed<CardChoice[]>(() => [
  ...stepSections(doc.value, catalog.value, query.value, props.stage)
    .flatMap(({ heading, items }) => items.map((item, index) => (index === 0 ? { ...item, heading } : item))),
  // Offered only once the list is complete: Enter pressed early would otherwise take the words typed
  // for something the list has.
  ...(query.value.trim() && (catalog.value || failed.value) ? [{ ...ownStep(query.value), heading: 'Your own words' }] : []),
])

function choose(option: CardChoice): void {
  if (!option.value) return
  emit('choose', option.value)
  if (option.key === 'own-step') query.value = ''
}
</script>

<template>
  <div class="grid min-w-0 gap-2">
    <p
      v-if="catalogReason"
      class="px-1 text-xs text-text-muted"
    >
      {{ catalogReason }}
    </p>
    <CardChoiceList
      v-model:query="query"
      :options="options"
      search-label="Search steps"
      list-label="Steps"
      placeholder="Search steps…"
      :disabled-note="studio.editable.value ? undefined : 'Nothing can be added while editing is unavailable.'"
      @choose="choose"
      @close="emit('close')"
    />
  </div>
</template>
