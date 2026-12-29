<script setup lang="ts">
import type { ArrowEnd, NodeKind } from '@cascade/model'
import { computed, ref, shallowRef, watch } from 'vue'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { addChoices, type CardChoice } from '~/studio/addList'
import type { CardRef } from '~/studio/cards'
import { createOutcome } from '~/studio/createAndConnect'
import { valueKind } from '~/studio/canvasCards'
import { findStage } from '~/studio/pipelineStages'
import CardChoiceList from './CardChoiceList.vue'

/**
 * Everything that can be put on a canvas, in one searchable list (see studio/addList.ts). The
 * toolbar's Add, the search on the canvas and "What is this?" all show it.
 */
const props = defineProps<{
  /** An arrow released on empty canvas: each component says what its connection would be. */
  source?: ArrowEnd
  /** The one selected card. A stage takes steps. */
  into?: CardRef
  /** How many boxes the choice turns into something, when that is what is asked. */
  boxes?: number
  /** What was typed before the list could take it. */
  typed?: string
}>()
const emit = defineEmits<{ choose: [value: string], chooseExisting: [card: CardRef], close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog, failed, catalogReason } = useCatalog()
const query = ref('')
watch(() => props.typed, (typed) => {
  if (typed) query.value = typed
}, { immediate: true })
const open = shallowRef<ReadonlySet<string>>(new Set())

const options = computed<CardChoice[]>(() => {
  const { source } = props
  const choices = addChoices({
    doc: doc.value,
    catalog: catalog.value,
    page: studio.page.value,
    query: query.value,
    open: open.value,
    existing: !source && !props.boxes,
    into: props.into?.kind === 'stage' ? findStage(doc.value, props.into.id) : undefined,
    boxes: !!props.boxes,
    loading: !catalog.value && !failed.value,
  })
  if (source?.kind !== 'component') return choices
  return choices.map((choice) => {
    if (choice.value === undefined || valueKind(choice.value) !== 'component') return choice
    const { action, label } = createOutcome(doc.value, source.id, choice.value as NodeKind)
    return action === 'connect' || action === 'flip' ? { ...choice, detail: label } : choice
  })
})

function choose(option: CardChoice): void {
  if (option.opens) {
    const next = new Set(open.value)
    if (!next.delete(option.opens)) next.add(option.opens)
    open.value = next
  }
  else if (option.existing) emit('chooseExisting', option.existing)
  else if (option.value) emit('choose', option.value)
}
</script>

<template>
  <div class="grid min-w-0 gap-2">
    <CardChoiceList
      v-model:query="query"
      :options="options"
      search-label="Search everything you can add"
      list-label="Parts to add"
      placeholder="Search: database, S3, deploy…"
      :disabled-note="studio.editable.value ? undefined : 'Nothing can be added while editing is unavailable.'"
      @choose="choose"
      @close="emit('close')"
    />
    <p
      v-if="catalogReason"
      class="px-1 text-xs text-text-muted"
    >
      {{ catalogReason }}
    </p>
  </div>
</template>
